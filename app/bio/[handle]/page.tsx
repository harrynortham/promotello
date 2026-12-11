import type { Metadata } from "next";
import { Suspense } from "react";
import { staticMapUrl } from "@/lib/static-map";
import { PlacePage, rightNow } from "@/components/place-page";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { BusinessClosedNotice } from "@/components/closed-notice";
import { addressParts, directionsUrl, townToShow } from "@/lib/address";
import { readStarterRow } from "@/lib/starter";
import { absoluteUrl, siteName, truncate } from "@/lib/site";
import { handlePath, offerPath } from "@/lib/slugs";
import { worthIndexing } from "@/lib/indexing";
import { businessJsonLd, breadcrumbJsonLd } from "@/lib/business-schema";
import { getLiveCities } from "@/lib/cities";
import {
    arrangement,
    bioAccent,
    noticeShowing,
} from "@/lib/bio-sections";
import { type HoursRow } from "@/lib/business-hours";
import { createClient } from "@/utils/supabase/server";

// The page a business puts in its Instagram bio.
//
// Served at /@theirhandle by a rewrite in proxy.ts, because a folder
// called "@..." in app/ is a parallel route slot rather than a path.
//
// It is not the business page with the furniture taken off. Somebody
// arriving here came from a bio on a phone, has one thumb and about
// four seconds, and wants one of five things: what's on, the card, the
// menu, a table, or the way there. So it is a column of buttons in that
// order, and nothing else — no directory, no search, no other
// businesses, nothing of ours above theirs.
//
// Which is the whole bargain. A business swaps its bio link for this
// one because this one is better for them than what was there, and
// their followers arrive on Promotello as a side effect. The moment it
// reads as our page with their name on it, they take it down.

type PageProps = {
    params: Promise<{ handle: string }>;
    // ?c=<token> is the one-tap claim, for a business we messaged on
    // purpose. The token is the proof, exactly as it is in the preview
    // link -- this is the same secret on an address that reads as
    // theirs, because nobody opens a /business/preview/... URL from a
    // DM (20270315090000).
    searchParams?: Promise<{ c?: string; error?: string; ended?: string }>;
};

type BioBusiness = {
    id: string;
    slug: string;
    name: string;
    approval_status: string;
    closed_at: string | null;
    is_sample: boolean | null;
    description: string | null;
    bio_tagline: string | null;
    logo_url: string | null;
    cover_image_url: string | null;
    category: string;
    website_url: string | null;
    menu_url: string | null;
    booking_url: string | null;
    phone: string | null;
    whatsapp: string | null;
    bio_notice: string | null;
    bio_notice_until: string | null;
    bio_accent: string | null;
    google_review_url: string | null;
    instagram_url: string | null;
    facebook_url: string | null;
    x_url: string | null;
    youtube_url: string | null;
    linkedin_url: string | null;
    tiktok_url: string | null;
    business_locations: {
        latitude: number | null;
        longitude: number | null;
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        region: string | null;
        postal_code: string | null;
        country_code: string | null;
        street_private: boolean | null;
        time_zone: string | null;
    }[];
};

async function findByHandle(handle: string) {
    const supabase = await createClient();

    const { data: row } = await supabase
        .from("business_handles")
        .select("business_id, is_current, handle")
        .eq("handle", handle.toLowerCase())
        .maybeSingle();

    if (!row) return { business: null, movedTo: null };

    // RLS decides whether this business is anybody's to see. A handle
    // for a page that is not public resolves to nothing, exactly as the
    // business page would.
    const { data: business } = await supabase
        .from("businesses")
        .select(
            `
                id, slug, name, approval_status, is_sample, description, logo_url, cover_image_url, category,
                closed_at,
                contact_email,
                website_url, menu_url, booking_url, phone,
                whatsapp, bio_notice, bio_notice_until, bio_accent, bio_tagline, google_review_url,
                instagram_url, facebook_url, x_url, youtube_url, linkedin_url, tiktok_url,
                business_locations (
                    address_line_1, address_line_2, city, region, postal_code, country_code,
                    street_private, time_zone, latitude, longitude
                )
            `,
        )
        .eq("id", row.business_id)
        .maybeSingle();

    if (!business) return { business: null, movedTo: null };

    if (!row.is_current) {
        // They changed their handle. The old one keeps working, which is
        // the point of keeping it, and sends people to the new address
        // so the one in circulation slowly becomes the right one.
        const { data: current } = await supabase
            .from("business_handles")
            .select("handle")
            .eq("business_id", row.business_id)
            .eq("is_current", true)
            .maybeSingle();

        return { business: business as BioBusiness, movedTo: current?.handle ?? null };
    }

    return { business: business as BioBusiness, movedTo: null };
}

import { stillRunning } from "@/lib/offers";
import { businessHasPro } from "@/lib/billing";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    await connection();

    const { handle } = await params;
    const { business } = await findByHandle(handle);

    if (!business) return { title: "Not found", robots: { index: false } };

    const location = business.business_locations?.[0] ?? null;

    // "Harbour Grind, Clifton, Bristol": the area and the town people
    // search for. The address is not in the URL any more, so the title
    // is where it has to be.
    //
    // The town is theirs where they gave one: a Kingswood café filed
    // under South Gloucestershire is searched for as Kingswood, and that
    // is what it calls itself (docs/MULTI-CITY.md).
    const town = townToShow(location);
    const where = [location?.region, town]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");
    const place = town ? ` in ${town}` : "";

    // A page published before it was claimed has no offers and no card
    // and cannot have, so neither the title nor the description may
    // promise either (20270307090000).
    const unclaimed = business.approval_status !== "approved";

    const description = truncate(
        business.description ||
            (unclaimed
                ? `${business.name} is a ${business.category.toLowerCase()} business${place}, on ${siteName}. Is it yours? Claim the page free.`
                : `${business.name} is a ${business.category.toLowerCase()} business${place}. See their latest offers and opening hours on ${siteName}.`),
    );

    const path = handlePath(handle);

    return {
        title: where
            ? unclaimed
                ? `${business.name}, ${where}`
                : `${business.name}, ${where}: offers and stamp card`
            : business.name,
        description,
        // This page, not the old address. It is the business's one page
        // now and the other one redirects here.
        alternates: { canonical: absoluteUrl(path) },
        // A demo listing never appears in search. Nor does a page we
        // built that nobody has claimed: it works for anyone we send
        // the link to and it is not ours to advertise (lib/indexing.ts).
        // follow stays on either way, because the links off it are real.
        robots: business.is_sample
            ? { index: false, follow: false }
            : worthIndexing({ unclaimed })
                ? undefined
                : { index: false, follow: true },
        openGraph: {
            type: "website",
            url: path,
            title: business.name,
            description,
            // No image named here: naming one overrides the
            // opengraph-image route beside this file.
        },
    };
}

// The link we sent them. One button, because the person reading it was
// written to by name and has already been asked -- the form beside this
// one is for a stranger who found the page, and asking somebody twice
// is how you lose them on a phone.
// Named, because calling Date.now() straight from a render is an
// impure call and the linter says so.
// Mockup 144's two columns: the left tells you about the place, the
// right is what you can do there. Every kind is in exactly one, so
// nothing is hidden or doubled between the sizes.

// A shell that prerenders, and the page inside it that cannot: the
// handle is looked up on every request and the offers are read live.
// Same shape as the business page, and the reason for it is the same —
// without the boundary the whole route bails out of prerendering and
// Next says so on every request.
export default function BioPage({ params, searchParams }: PageProps) {
    return (
        <Suspense fallback={<Loading />}>
            <BioContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}

// The page's own shape (212, 213): the column it stands in, the name
// block on the left and the rows on the right. It drew a centred
// max-w-lg stack with a logo tile above three bars, which is the page
// this was two rebuilds ago -- so what loaded replaced a narrow
// single column with a 1104 one in two piles.
//
// No cover photo in it. A cover is optional, and drawing one for a
// place without it would be a worse jump than the 320px it saves for
// a place with one.
function Loading() {
    const block = "animate-pulse rounded-[18px] bg-brand-ink/10";

    return (
        <main className="min-h-screen bg-brand-paper">
            <div
                className="mx-auto w-full max-w-lg px-5 py-5 lg:max-w-[1104px] lg:px-8"
                role="status"
                aria-label="Loading"
            >
                <div className="flex flex-col gap-[14px] lg:flex-row lg:items-start lg:gap-[56px]">
                    {/* The name block: the logo, the name, the line
                        under it and the two buttons. */}
                    <div className="flex min-w-0 flex-col gap-4 lg:flex-[1_1_340px]">
                        <div className={`size-[72px] rounded-[50%] ${block}`} />
                        <div className={`h-10 w-64 max-w-full ${block}`} />
                        <div className={`h-5 w-full max-w-sm ${block}`} />

                        <div className="flex gap-2.5">
                            <div className={`h-[52px] flex-1 rounded-full ${block}`} />
                            <div className={`h-[52px] flex-1 rounded-full ${block}`} />
                        </div>
                    </div>

                    {/* An offer and a stamp card, at the small row's
                        own height (230). */}
                    <div className="flex min-w-0 flex-col gap-2.5 lg:flex-[1_1_340px]">
                        <div className={`h-4 w-28 ${block}`} />
                        <div className={`h-[86px] rounded-[16px] ${block}`} />
                        <div className={`h-[86px] rounded-[16px] ${block}`} />
                    </div>
                </div>
            </div>
        </main>
    );
}

async function BioContent({ params, searchParams }: PageProps) {
    await connection();

    const { handle } = await params;
    const { c: offeredToken, error: claimError, ended: endedReason } = (await searchParams) ?? {};
    const { business, movedTo } = await findByHandle(handle);

    if (!business) notFound();

    if (movedTo) redirect(`/@${movedTo}`);

    // The shop has gone, and its posters have not. The row is still
    // readable so customers' cards and vouchers keep naming it, and the
    // page says what happened instead of carrying on as though it is
    // open. The old shop page did this; this one is that page now.
    if (business.closed_at) {
        return <BusinessClosedNotice name={business.name} />;
    }

    const supabase = await createClient();
    const today = new Date().toISOString().slice(0, 10);

    const [
        { data: offers },
        { data: cards },
        { data: sectionRows },
        { data: links },
        { data: hours },
        { data: photos },
    ] = await Promise.all([
        supabase
            .from("offers")
            // max_redemptions and the count say whether there is any
            // left to take (232's "All gone"). Soonest to end first,
            // which is the order 232 asks for, with the ones that
            // never end behind them.
            .select("id, slug, title, discount, availability, expires_at, max_redemptions, redemption_count")
            .eq("business_id", business.id)
            .eq("approval_status", "approved")
            .or(stillRunning(today))
            .is("plan_paused_at", null)
            .order("expires_at", { ascending: true, nullsFirst: false })
            .order("created_at", { ascending: false })
            .limit(12),
        supabase
            .from("stamp_card_programs")
            .select("id, stamps_required, reward, stamp_icon")
            .eq("business_id", business.id)
            .eq("is_active", true)
            .is("closed_at", null)
            .limit(1),
        // How they have arranged it. No rows at all is the ordinary
        // case and means the default order, not an empty page.
        supabase
            .from("bio_sections")
            .select("kind, position, enabled")
            .eq("business_id", business.id)
            .order("position"),
        supabase
            .from("bio_links")
            .select("id, label, url")
            .eq("business_id", business.id)
            .eq("enabled", true)
            .order("position"),
        supabase
            .from("business_hours")
            .select("day_of_week, is_closed, opens_at, closes_at")
            .eq("business_id", business.id),
        supabase
            .from("business_photos")
            .select("id, storage_path, caption, sort_order, cover_position")
            .eq("business_id", business.id)
            .is("plan_paused_at", null)
            .order("sort_order")
            .limit(6),
    ]);

    const {
        data: { user: viewer },
    } = await supabase.auth.getUser();

    const { data: follow } = viewer
        ? await supabase
              .from("business_followers")
              .select("business_id")
              .eq("business_id", business.id)
              .eq("user_id", viewer.id)
              .maybeSingle()
        : { data: null };

    // The order the place saved, as it saved it. A live offer was
    // held at the top until 11 Dec 2026; it is an ordinary row now.
    const sections = arrangement(sectionRows);
    const accent = bioAccent(business.bio_accent);
    const now = rightNow();
    const justJoined =
        !business.description && (offers ?? []).length === 0 && !cards?.[0];
    const notice = noticeShowing(business.bio_notice, business.bio_notice_until, new Date(now));
    // The day it comes down, as somebody would say it: a weekday
    // within the week, a date beyond it.
    const noticeUntil = (() => {
        if (!notice || !business.bio_notice_until) return null;

        const ends = new Date(`${business.bio_notice_until}T12:00:00Z`);
        if (Number.isNaN(ends.getTime())) return null;

        const days = Math.round((ends.getTime() - now) / 86_400_000);

        return days <= 6
            ? ends.toLocaleDateString("en-GB", { weekday: "long", timeZone: DEFAULT_TIME_ZONE })
            : ends.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: DEFAULT_TIME_ZONE });
    })();

    const location = business.business_locations?.[0] ?? null;
    // addressParts() leaves the street out when the business asked it to,
    // so the directions link goes to the area and the town -- which is
    // what a mobile trade would want it to do anyway.
    const lines = addressParts(location);
    const directions = directionsUrl(lines);
    const where = [location?.region, townToShow(location)]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");
    const card = cards?.[0] ?? null;
    // On Free the card keeps its holders and takes nobody new. The
    // poster for it is still in a window, so the page says so rather
    // than showing a way in that would refuse them.
    const cardClosedToNewMembers =
        Boolean(card) && !(await businessHasPro(supabase, business.id).catch(() => true));

    // Whether this visitor already holds one. Mockup 142's three
    // states turn on this: somebody new is invited to start a card,
    // somebody holding one is shown theirs, and nobody is ever
    // offered a second.
    const { data: held } = viewer && card
        ? await supabase
            .from("stamp_cards")
            .select("id, stamps, finished_at")
            .eq("program_id", card.id)
            .eq("user_id", viewer.id)
            .is("finished_at", null)
            .maybeSingle()
        : { data: null };
    // What this visitor is already holding from this place, so a row
    // can say "Open it" or "Done" instead of offering it again (232).
    const { data: grabbed } = viewer && (offers ?? []).length > 0
        ? await supabase
            .from("offer_redemptions")
            .select("offer_id, used_at")
            .eq("user_id", viewer.id)
            .in("offer_id", (offers ?? []).map((offer) => offer.id))
        : { data: null };

    const holding = new Map(
        ((grabbed ?? []) as { offer_id: string; used_at: string | null }[]).map((row) => [
            row.offer_id,
            row.used_at,
        ]),
    );

    // Shaped once here so Block can stay a plain switch over kinds.
    const page = { ...business, hours: hours ?? [], photos: photos ?? [] };

    // What a search engine reads. This page is the business's page
    // now, so the LocalBusiness record belongs here rather than on the
    // address that redirects to it. Never on a demo listing or an
    // unclaimed page: both are noindex, and marking up a page we ask
    // nobody to find is telling Google about a business that has not
    // agreed to be told about.
    const indexed =
        !business.is_sample &&
        worthIndexing({ unclaimed: business.approval_status !== "approved" });
    const pageUrl = absoluteUrl(handlePath(handle));
    // The breadcrumb goes to the city's page, so it is the city's own
    // name and slug -- their word for their town has no page of its own.
    const cityPage = location?.city
        ? ((await getLiveCities()).find((city) => city.name === location.city) ?? null)
        : null;

    const schema = indexed
        ? [
              businessJsonLd({
                  business,
                  location,
                  hours: hours ?? [],
                  offers: (offers ?? []).map((offer) => ({
                      title: offer.title,
                      description: null,
                      expires_at: null,
                      path: offerPath(offer),
                  })),
                  pageUrl,
              }),
              breadcrumbJsonLd({ businessName: business.name, pageUrl, city: cityPage }),
          ]
        : [];

    // A page nobody has claimed, which is the one we send a business to
    // from an Instagram message. Everybody else arrives here from a bio
    // that only exists once somebody has claimed it, so on an unclaimed
    // page the owner is the likeliest reader by a distance — and there
    // are no offers to push down, because an unclaimed page cannot have
    // any (20270307090000).
    const unclaimed = business.approval_status !== "approved";

    // Only a token that actually claims this business, and only while
    // it still would. Anything else gets the ordinary panel, which asks
    // rather than hands anything over.
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // One call does both: a row back means the token claims this
    // business, and it is also the offer and card we drew up for them.
    const { data: exampleRows } =
        unclaimed && offeredToken && uuid.test(offeredToken)
            ? await supabase.rpc("preview_examples", {
                requested_business_id: business.id,
                candidate: offeredToken,
            })
            : { data: null };

    const examples = readStarterRow(exampleRows);
    const tokenClaims = Boolean(
        exampleRows && (Array.isArray(exampleRows) ? exampleRows.length > 0 : true),
    );
    // Every link out carries where it came from, so the business can be
    // told whether its bio is worth the slot it takes up.
    const onward = (path: string) => `${path}?ref=bio`;

    return (
        <PlacePage
            business={business}
            page={page}
            sections={sections}
            accent={accent}
            now={now}
            offers={(offers ?? []).map((offer) => ({
                ...offer,
                // "All gone" when a capped offer has run out, and
                // what this visitor is already holding (232).
                allGone:
                    offer.max_redemptions !== null &&
                    (offer.redemption_count ?? 0) >= offer.max_redemptions,
                grabbed: holding.has(offer.id),
                usedAt: holding.get(offer.id) ?? null,
            }))}
            card={card}
            cardClosedToNewMembers={cardClosedToNewMembers}
            held={held}
            links={links ?? []}
            lines={lines}
            directions={directions}
            where={where}
            notice={notice}
            noticeUntil={noticeUntil}
            justJoined={justJoined}
            mapUrl={staticMapUrl(business.business_locations?.[0] ?? { latitude: null, longitude: null })}
            viewer={viewer}
            follow={follow}
            handle={handle}
            hours={hours ?? []}
            photos={photos ?? []}
            examples={examples}
            schema={schema}
            pageUrl={pageUrl}
            offeredToken={offeredToken}
            claimError={claimError}
            endedReason={endedReason}
            unclaimed={unclaimed}
            tokenClaims={tokenClaims}
            onward={onward}
        />
    );
}
