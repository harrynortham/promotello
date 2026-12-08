import { cacheLife } from "next/cache";

import { previewImageFor } from "@/lib/business-photos";
import { getCategoryGroups, type CategoryGroup } from "@/lib/categories";
import { placeOf, type ListingBusiness, type ListingOffer, type LocationRow } from "@/lib/listing-filters";
import { createPublicClient } from "@/utils/supabase/public";

// Public listings for the customer pages. Everything is read with the
// anonymous client, so RLS limits it to approved businesses and live
// (approved, unexpired, unpaused) offers: exactly what a visitor can see.
//
// The catalogue is small — tens of rows — so pages load all of it once
// (cached for a few minutes, shared by everyone) and filter in memory. The
// listings only render a screenful at a time (lib/listing-filters pageOf),
// so what grows with the catalogue is this read, not the page.
//
// The signal to change it is this read passing roughly a thousand rows, or
// a city page waiting on a read of every city. Then: filter in the query —
// city and area through business_locations, category through category_id,
// search through a tsvector — and page with .range(). Two things here
// depend on having everything, and would have to be answered their own way:
// the list of areas to filter by, and the interleave that stops the newest
// city taking the whole first screen.
//
// The shapes, and everything that groups or filters them, are in
// lib/listing-filters.ts and re-exported here.
export * from "@/lib/listing-filters";

import { parseNear, type Near } from "@/lib/listing-filters";
import { DEFAULT_COUNTRY, lookupPostcode } from "@/lib/places/index";

function inCity(locations: LocationRow | LocationRow[] | null, cityId: string | undefined) {
    if (!cityId) return true;
    const rows = Array.isArray(locations) ? locations : locations ? [locations] : [];
    return rows.some((location) => location.city_id === cityId);
}

function one<T>(value: T | T[] | null): T | null {
    return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function getCategories(): Promise<CategoryGroup[]> {
    "use cache";
    cacheLife("hours");

    return getCategoryGroups(createPublicClient());
}

// Every live offer, or only one city's when given its id.
export async function getLiveOffers(cityId?: string): Promise<ListingOffer[]> {
    "use cache";
    cacheLife("minutes");

    const { data, error } = await createPublicClient()
        .from("offers")
        .select(
            `
                id, slug, title, discount, description, availability,
                expires_at, created_at, image_url, category, category_id,
                kind, redemption_count, max_redemptions,
                businesses!inner (
                    id, slug, name, logo_url, is_sample, closed_at,
                    business_locations ( region, city, city_id, area_id, latitude, longitude )
                )
            `,
        )
        // Invented places never appear in a customer-facing list.
        //
        // The sample businesses exist to populate the site before
        // launch, and until now every listing showed their offers with
        // an "Example" badge -- the homepage, /offers, /explore,
        // /categories, the customer dashboard and the "more like this"
        // under a real offer. A customer cannot tell a badge from a
        // business, and nothing on those cards can be claimed (M9).
        //
        // Their own pages still answer, badged, because the marketing
        // screenshots link to them. They are simply not listed, which
        // is the same rule a closed business already follows.
        .eq("businesses.is_sample", false)
        .order("created_at", { ascending: false });

    if (error) {
        throw error;
    }

    return data.flatMap((row) => {
        const business = one(row.businesses);

        // A closed business keeps its row so customers' cards and vouchers
        // still name the shop; it just isn't listed any more.
        if (!business || business.closed_at || !inCity(business.business_locations, cityId)) {
            return [];
        }

        return [
            {
                id: row.id,
                slug: row.slug,
                title: row.title,
                discount: row.discount,
                description: row.description,
                availability: row.availability,
                expiresAt: row.expires_at,
                createdAt: row.created_at,
                imageUrl: row.image_url,
                categoryId: row.category_id,
                categoryName: row.category,
                kind: row.kind,
                redemptionCount: row.redemption_count,
                maxRedemptions: row.max_redemptions,
                business: {
                    id: business.id,
                    slug: business.slug,
                    name: business.name,
                    logoUrl: business.logo_url,
                    ...placeOf(business.business_locations),
                    isSample: business.is_sample,
                },
            },
        ];
    });
}

// Every approved business, or only one city's when given its id.
export async function getPublicBusinesses(cityId?: string): Promise<ListingBusiness[]> {
    "use cache";
    cacheLife("minutes");

    const { data, error } = await createPublicClient()
        .from("businesses")
        .select(
            `
                id, slug, name, description, logo_url, cover_image_url, category, category_id, created_at, is_sample,
                closed_at, approval_status,
                business_handles ( handle, is_current ),
                business_photos ( storage_path, sort_order, plan_paused_at ),
                business_locations ( region, city, city_id, area_id, latitude, longitude ),
                offers ( slug, title, discount, image_url, created_at )
            `,
        )
        .order("created_at", { ascending: false });

    if (error) {
        throw error;
    }

    // A page we built and published before anybody claimed it is
    // deliberately not in here. It is reachable at its own address by
    // anyone we send the link to, and it is in no listing, no search and
    // no sitemap until its business takes it over — which is the whole
    // of the rule, kept in one place because this function is what the
    // home page, /businesses, /explore, the area pages and the category
    // pages all read.
    //
    // RLS hands us approved businesses and unclaimed listed pages, and
    // nothing else, so anything not approved is the latter.
    return data
        .filter(
            (row) =>
                !row.closed_at
                && row.approval_status === "approved"
                // And not an invented one. The sample businesses are
                // here to populate the site before launch, and they
                // were listed everywhere a real business is, badged
                // "Example" -- which a customer cannot tell from a
                // business, on a card whose offers cannot be claimed
                // (M9). Their own pages still answer, as an unclaimed
                // page does; they are simply not listed.
                && !row.is_sample
                && inCity(row.business_locations, cityId),
        )
        .map((row) => {
        // RLS only returns live offers here; newest first.
        const offers = [...(row.offers ?? [])].sort((a, b) =>
            b.created_at.localeCompare(a.created_at),
        );
        const latest = offers[0] ?? null;

        return {
            id: row.id,
            slug: row.slug,
            handle: row.business_handles?.find((entry) => entry.is_current)?.handle ?? null,
            name: row.name,
            description: row.description,
            logoUrl: row.logo_url,
            categoryId: row.category_id,
            categoryName: row.category,
            ...placeOf(row.business_locations),
            createdAt: row.created_at,
            offerCount: offers.length,
            // Its own cover photo, or else its newest offer photo.
            // Their first photo, then the drawn cover, then the
            // newest offer photo. previewImageFor() answers the first two.
            coverImageUrl:
                previewImageFor(row.business_photos, row, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") ??
                offers.find((offer) => offer.image_url)?.image_url ??
                null,
            isSample: row.is_sample,
            topOffer: latest
                ? { slug: latest.slug, title: latest.title, discount: latest.discount }
                : null,
        };
    });
}

// Where to measure "nearest" from, given what is in the address bar.
//
// Either a point the browser gave ("51.45,-2.58") or a postcode the
// visitor typed, which is looked up the same way a business's is
// (lib/places). Nothing about the visitor is stored either way: the point
// is in the URL, and the only thing kept is the postcode's own answer,
// which is about the postcode and not about them (20270507090000).
export async function pointNear(value: string | undefined): Promise<Near | null> {
    const asked = parseNear(value);

    if (!asked) return null;
    if ("latitude" in asked) return asked;

    const answer = await lookupPostcode(DEFAULT_COUNTRY, asked.postcode);

    return answer.ok ? { latitude: answer.lookup.latitude, longitude: answer.lookup.longitude } : null;
}
