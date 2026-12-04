import { isInCategory, topLevelFor, type CategoryGroup } from "@/lib/categories";
import { OFFER_KINDS, kindFromSlug, type OfferKind } from "@/lib/offer-kinds";
import { distanceKm } from "@/lib/geo";
import { placeKey } from "@/lib/places/similar";

// Shapes, grouping and filtering for the public listings. Kept apart from
// lib/listings.ts, which fetches them, so this file imports nothing from
// Next.js or Supabase and can be unit tested on its own
// (tests/unit/listing-filters.test.ts).

export type ListingPlace = {
    area: string | null;
    areaId: string | null;
    city: string | null;
    cityId: string | null;
    // From the postcode (20270507090000), and only ever used to order a
    // listing by how near it is. Nothing about the visitor is stored to
    // work that out: the point they are measured from is in the address
    // bar and goes when they leave.
    //
    // Optional, because a listing that will never be ordered by distance
    // -- the preview the edit form draws -- has no reason to carry it.
    latitude?: number | null;
    longitude?: number | null;
};

export type ListingOffer = {
    id: string;
    slug: string;
    title: string;
    discount: string;
    description: string;
    availability: string;
    expiresAt: string;
    createdAt: string;
    imageUrl: string | null;
    categoryId: string | null;
    categoryName: string;
    // What kind of offer it is; the headline in discount is built from
    // it. See lib/offer-kinds.ts.
    kind: string;
    redemptionCount: number;
    maxRedemptions: number | null;
    business: ListingPlace & {
        id: string;
        slug: string;
        name: string;
        logoUrl: string | null;
        // One of the sample businesses that show how Promotello works.
        isSample: boolean;
    };
};

export type ListingBusiness = ListingPlace & {
    id: string;
    slug: string;
    // Their page is /@handle; the slug is kept so an old link still
    // resolves and so businessPath() has a fallback.
    handle: string | null;
    name: string;
    description: string | null;
    logoUrl: string | null;
    categoryId: string | null;
    categoryName: string;
    createdAt: string;
    offerCount: number;
    coverImageUrl: string | null;
    // One of the sample businesses that show how Promotello works.
    isSample: boolean;
    topOffer: { slug: string; title: string; discount: string } | null;
};

export type LocationRow = {
    region: string | null;
    city: string | null;
    city_id: string | null;
    area_id: string | null;
    latitude?: number | null;
    longitude?: number | null;
};

// A business can have several locations; its first one is the one shown.
export function placeOf(locations: LocationRow | LocationRow[] | null): ListingPlace {
    const location = Array.isArray(locations) ? locations[0] : locations;

    return {
        area: location?.region || location?.city || null,
        areaId: location?.area_id ?? null,
        city: location?.city ?? null,
        cityId: location?.city_id ?? null,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
    };
}

// Where the visitor said they are, for ordering by distance. Either a
// point from their browser or a postcode they typed; nothing is kept.
export type Near = { latitude: number; longitude: number };

// Nearest first, and anything we have no coordinates for last -- behind
// the furthest business rather than in front of the nearest, because a
// listing with no postcode looked up yet is not nearby, it is unknown.
export function byDistanceFrom<T>(near: Near, placeOfItem: (item: T) => ListingPlace) {
    return (a: T, b: T) => {
        const far = (item: T) => {
            const place = placeOfItem(item);

            return place.latitude == null || place.longitude == null
                ? Number.POSITIVE_INFINITY
                : distanceKm(near.latitude, near.longitude, place.latitude, place.longitude);
        };

        return far(a) - far(b);
    };
}

// ---------------------------------------------------------------------------
// Filtering and sorting
// ---------------------------------------------------------------------------

export type OfferSort = "newest" | "ending-soon" | "popular" | "nearest";

export function parseOfferSort(value: string | undefined): OfferSort {
    return value === "ending-soon" || value === "popular" || value === "nearest" ? value : "newest";
}

// "lat,lng" from the browser, or a postcode the visitor typed. Parsed
// here; a postcode is looked up by the page, because that needs the
// network and this file has none.
export function parseNear(value: string | undefined): Near | { postcode: string } | null {
    if (!value?.trim()) return null;

    const point = value.trim().match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);

    if (point) {
        const latitude = Number(point[1]);
        const longitude = Number(point[2]);

        return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180
            ? { latitude, longitude }
            : null;
    }

    return { postcode: value.trim() };
}

function matchesSearch(text: string, search: string) {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const haystack = text.toLowerCase();
    return words.every((word) => haystack.includes(word));
}

export function filterOffers(
    offers: ListingOffer[],
    groups: CategoryGroup[],
    { category, area, kind, search, sort = "newest", near }: {
        category?: string;
        area?: string;
        // The ?type= slug, not the kind itself. One nobody recognises
        // filters nothing, so a stale link is a full listing rather than
        // an empty page.
        kind?: string;
        search?: string;
        sort?: OfferSort;
        // Where to measure from, for sort === "nearest". Without it that
        // sort has nothing to do and falls back to newest.
        near?: Near | null;
    },
) {
    const wanted = kindFromSlug(kind);

    const filtered = offers.filter(
        (offer) =>
            (!category || isInCategory(offer.categoryId, category, groups)) &&
            inArea(offer.business, area) &&
            (!wanted || offer.kind === wanted) &&
            (!search ||
                matchesSearch(
                    `${offer.title} ${offer.discount} ${offer.description} ${offer.business.name} ${offer.categoryName} ${offer.business.area ?? ""} ${offer.business.city ?? ""}`,
                    search,
                )),
    );

    if (sort === "nearest" && near) {
        return filtered.sort(byDistanceFrom(near, (offer) => offer.business));
    }

    return filtered.sort((a, b) => {
        if (sort === "ending-soon") {
            return a.expiresAt.localeCompare(b.expiresAt);
        }

        if (sort === "popular") {
            return b.redemptionCount - a.redemptionCount || b.createdAt.localeCompare(a.createdAt);
        }

        return b.createdAt.localeCompare(a.createdAt);
    });
}

// The directory's default order: businesses with a live offer first,
// then newest. A page with something to claim on it is the one worth
// the first screen.
export function byDirectoryOrder(a: ListingBusiness, b: ListingBusiness) {
    return (
        Number(b.offerCount > 0) - Number(a.offerCount > 0) ||
        b.createdAt.localeCompare(a.createdAt)
    );
}

export function filterBusinesses(
    businesses: ListingBusiness[],
    groups: CategoryGroup[],
    { category, area, search }: { category?: string; area?: string; search?: string },
) {
    return businesses.filter(
        (business) =>
            (!category || isInCategory(business.categoryId, category, groups)) &&
            inArea(business, area) &&
            (!search ||
                matchesSearch(
                    `${business.name} ${business.description ?? ""} ${business.categoryName} ${business.area ?? ""} ${business.city ?? ""}`,
                    search,
                )),
    );
}

export type ListingArea = {
    // Null only for a location saved before areas had ids.
    id: string | null;
    name: string;
    cityId: string | null;
    cityName: string | null;
    count: number;
};

// Areas with at least one business, busiest first. Grouped by area id, so
// Bristol's City Centre and Bath's stay two separate areas rather than
// being added together under one name.
export function areasFrom(places: ListingPlace[]): ListingArea[] {
    const areas = new Map<string, ListingArea>();

    for (const place of places) {
        if (!place.area) continue;

        // Locations saved before areas had ids fall back to the name, which
        // is still unique inside one city.
        const key = place.areaId ?? `${place.cityId ?? ""}:${place.area}`;
        const found = areas.get(key);

        if (found) {
            found.count += 1;
        } else {
            areas.set(key, {
                id: place.areaId,
                name: place.area,
                cityId: place.cityId,
                cityName: place.city,
                count: 1,
            });
        }
    }

    return [...areas.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export type ListingKind = {
    kind: OfferKind;
    label: string;
    slug: string;
    count: number;
};

// The types this listing has something in, in the order the picker lists
// them, so the filter doesn't reshuffle as offers come and go. "Something
// else" is never offered: it is the escape hatch, not a type anyone would
// browse by.
export function kindsFrom(offers: ListingOffer[]): ListingKind[] {
    const counts = new Map<string, number>();

    for (const offer of offers) {
        counts.set(offer.kind, (counts.get(offer.kind) ?? 0) + 1);
    }

    return OFFER_KINDS.flatMap((spec) => {
        const count = counts.get(spec.kind) ?? 0;

        return spec.slug && spec.filterLabel && count > 0
            ? [{ kind: spec.kind, label: spec.filterLabel, slug: spec.slug, count }]
            : [];
    });
}

// Whether a listing is in this exact area. Matched on the area's id so two
// cities' "City Centre" stay apart; locations saved before areas had ids
// fall back to the name within the same city.
export function isInArea(place: ListingPlace, area: ListingArea) {
    return area.id && place.areaId
        ? place.areaId === area.id
        : placeKey(place.area) === placeKey(area.name) && place.cityId === area.cityId;
}

// Whether a listing is in the area the visitor picked. Areas are filtered by
// name because that is what the address bar carries (?area=Clifton), which
// only works once the listings have been narrowed to one city — so callers
// showing every city send people to the city's own page first.
//
// Matched on place keys, so a hand-typed or hand-edited link works:
// ?area=clifton and ?area=Clifton are the same request. An area that has
// been renamed is resolved before this, by areaNameFor().
export function inArea(place: ListingPlace, area: string | undefined) {
    return !area || placeKey(place.area) === placeKey(area);
}

// The live cities an area name belongs to. Used to send a bare
// /offers?area=Clifton to the city that owns Clifton.
export function citiesWithArea(places: ListingPlace[], area: string) {
    const wanted = placeKey(area);

    return [
        ...new Set(
            places.filter((place) => placeKey(place.area) === wanted).map((place) => place.cityId),
        ),
    ].filter((cityId): cityId is string => cityId !== null);
}

// Takes one listing from each city in turn, keeping each city's own order.
//
// Everything is newest-first, so a list spanning several cities is otherwise
// filled by whichever city joined most recently: three cities live, and the
// newest one owns the whole first screen. Nobody outside that city is served
// by that.
//
// Only for lists that span cities. One city, or an explicit sort the visitor
// asked for, is left exactly as it is.
export function interleaveByCity<T>(items: T[], cityOf: (item: T) => string | null): T[] {
    const cities = new Map<string, T[]>();

    for (const item of items) {
        const key = cityOf(item) ?? "";
        const found = cities.get(key);

        if (found) {
            found.push(item);
        } else {
            cities.set(key, [item]);
        }
    }

    if (cities.size < 2) return items;

    const queues = [...cities.values()];
    const longest = Math.max(...queues.map((queue) => queue.length));
    const mixed: T[] = [];

    for (let index = 0; index < longest; index++) {
        for (const queue of queues) {
            if (index < queue.length) mixed.push(queue[index]);
        }
    }

    return mixed;
}

// A picture to stand for a neighbourhood, taken from a business that is in
// it. Without one, every area page falls back to the city's own photo and
// they all look identical.
//
// The longest-standing business is used rather than the newest, so the
// backdrop doesn't change each time someone new joins the street.
// ListingBusiness.coverImageUrl already falls back to a business's newest
// offer photo, so this finds one whether or not covers have been uploaded.
export function areaPhoto(businesses: ListingBusiness[]) {
    return [...businesses]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .find((business) => business.coverImageUrl)?.coverImageUrl ?? null;
}

// Live offer count per top-level category slug.
export function offerCountsByCategory(offers: ListingOffer[], groups: CategoryGroup[]) {
    const counts: Record<string, number> = {};

    for (const offer of offers) {
        const group = topLevelFor(offer.categoryId, groups);

        if (group) {
            counts[group.slug] = (counts[group.slug] ?? 0) + 1;
        }
    }

    return counts;
}

export function categoryImage(group: Pick<CategoryGroup, "slug" | "image_url">) {
    return group.image_url ?? `/images/categories/${group.slug}.jpg`;
}

// The picture at the top of a category page, which is a subcategory's own
// when it has one.
//
// The fallback is the parent's picture rather than
// /images/categories/<subcategory>.jpg, because those files do not exist:
// there are six, one per top-level group, and forty-four subcategories.
// Guessing a path for the other thirty-eight would put a broken image at
// the top of the page in place of a correct one.
export function categoryPageImage(
    group: Pick<CategoryGroup, "slug" | "image_url">,
    subcategory?: Pick<CategoryGroup, "image_url"> | null,
) {
    return subcategory?.image_url ?? categoryImage(group);
}

// One screenful of a listing. 24 divides by 2, 3 and 4, so the last row of
// an offers grid is full at every breakpoint.
export const PAGE_SIZE = 24;

// Businesses come fewer at a time: the cards are half as tall again, and
// the grid stops at three across rather than four, so 24 of them is a long
// way to the foot of the page. 18 divides by 2 and 3.
export const BUSINESS_PAGE_SIZE = 18;

// How far "Show more" goes before a page would be too much HTML to send at
// once. Nothing live is near it; reaching it is the sign that the listings
// should be paged in the database rather than filtered in memory.
export const MAX_PAGES = 10;

// How much of a filtered listing to render, from ?show= in the URL.
//
// The number is how many results to show, not which page: each press adds
// another screenful below the last, so nobody loses their place or has to
// find the row they were reading again. It comes from the URL, so it is
// rounded to whole screenfuls and held between one and the cap.
export function pageOf<T>(items: T[], show: string | undefined, size = PAGE_SIZE) {
    const asked = Number.parseInt(show ?? "", 10);
    const wanted = Number.isFinite(asked) && asked > 0 ? Math.ceil(asked / size) : 1;
    const shown = Math.min(Math.min(wanted, MAX_PAGES) * size, items.length);

    return {
        shown: items.slice(0, shown),
        total: items.length,
        // Whether there is more to show, and the ?show= that shows it.
        more: items.length > shown && wanted < MAX_PAGES ? shown + size : null,
        // More results than we will render, however many times they press.
        capped: items.length > MAX_PAGES * size && wanted >= MAX_PAGES,
        // Whether this listing is longer than one screenful at all. A short
        // one says nothing about how much of it you can see.
        paged: items.length > size,
    };
}
