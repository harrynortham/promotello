// The names nobody has placed yet, and what to suggest about each.
//
// A business types the town it says it is in. The first time a name
// appears in a council it is unsorted: the page works, the listing
// waits. This is what the To sort list (mockup 194) is built from, and
// the count beside "Towns and cities" in the nav and on Today.
//
// No Next.js and no Supabase, so the page and the unit tests use the
// same code. The rows come from one query; everything that decides
// what a card says is here.

import { placeKey } from "@/lib/places/similar";
import { cleanTownName } from "@/lib/places/town-name";

export type UnsortedRow = {
    // What the business typed, exactly.
    town: string;
    district_code: string;
    district_name: string;
    built_up_area: string | null;
    travel_to_work_area: string | null;
    latitude: number | null;
    longitude: number | null;
    business_name: string;
    postcode: string | null;
    first_seen: string;
    // The town it was filed in before its own edit took it off the
    // list, when there was one. A business that has never been filed
    // has nothing here, which is most of them.
    moved_from?: string | null;
};

// What a sorted name already says, for the suggestions and the warning.
export type SortedElsewhere = {
    name_key: string;
    example_name: string;
    district_code: string;
    district_name: string;
    city_id: string;
    city_name: string;
    area_id: string | null;
    area_name: string | null;
    built_up_area: string | null;
};

export type TownCentre = {
    city_id: string;
    name: string;
    latitude: number | null;
    longitude: number | null;
};

export type Suggestion =
    | { kind: "town"; city_id: string; city_name: string; why: string }
    | { kind: "area"; city_id: string; city_name: string; area_id: string; area_name: string; why: string }
    | { kind: "new"; name: string; why: string };

export type ToSortCard = {
    name_key: string;
    // As first typed, and the other spellings people used.
    name: string;
    variants: string[];
    district_code: string;
    district_name: string;
    businesses: { name: string; postcode: string | null; moved_from?: string | null }[];
    leads: number;
    first_seen: string;
    suggestion: Suggestion | null;
    // The same name sorted somewhere else, under another council.
    elsewhere: SortedElsewhere | null;
};

const EARTH_KM = 6371;

export function distanceKm(
    a: { latitude: number | null; longitude: number | null },
    b: { latitude: number | null; longitude: number | null },
) {
    if (a.latitude === null || a.longitude === null || b.latitude === null || b.longitude === null) {
        return null;
    }

    const rad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = rad(b.latitude - a.latitude);
    const dLng = rad(b.longitude - a.longitude);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;

    return Math.round(2 * EARTH_KM * Math.asin(Math.sqrt(h)));
}

// Within this, a town's centre is close enough to be worth suggesting.
export const NEAR_KM = 10;

// The four, in order, first that applies (docs/UK-WIDE-SORTING.md).
//
// A suggestion is only ever a button. Nothing is filed by one.
export function suggestFor(
    card: Pick<ToSortCard, "name" | "district_name">,
    about: {
        builtUpArea: string | null;
        latitude: number | null;
        longitude: number | null;
    },
    sorted: SortedElsewhere[],
    towns: TownCentre[],
): Suggestion | null {
    // 1. A name already sorted in the same built-up area.
    if (about.builtUpArea) {
        const neighbour = sorted.find(
            (one) =>
                one.built_up_area &&
                placeKey(one.built_up_area) === placeKey(about.builtUpArea) &&
                placeKey(one.example_name) !== placeKey(card.name),
        );

        if (neighbour) {
            return {
                kind: "town",
                city_id: neighbour.city_id,
                city_name: neighbour.city_name,
                why: `${neighbour.example_name}, in the same built-up area (${about.builtUpArea}), is already in ${neighbour.city_name}.`,
            };
        }
    }

    // 2. The name matches an area of a town or city nearby.
    const asArea = sorted.find(
        (one) => one.area_name && placeKey(one.area_name) === placeKey(card.name),
    );

    if (asArea && asArea.area_id) {
        return {
            kind: "area",
            city_id: asArea.city_id,
            city_name: asArea.city_name,
            area_id: asArea.area_id,
            area_name: asArea.area_name!,
            why: `${card.name} is already an area of ${asArea.city_name}.`,
        };
    }

    // 3. A town or city's centre within 10 km.
    const near = towns
        .map((town) => ({ town, km: distanceKm(about, town) }))
        .filter((one): one is { town: TownCentre; km: number } => one.km !== null && one.km <= NEAR_KM)
        .sort((a, b) => a.km - b.km)[0];

    if (near) {
        return {
            kind: "town",
            city_id: near.town.city_id,
            city_name: near.town.name,
            why: `${near.km} km from ${near.town.name}'s centre.`,
        };
    }

    // 4. Its own place.
    const nearest = towns
        .map((town) => ({ town, km: distanceKm(about, town) }))
        .filter((one): one is { town: TownCentre; km: number } => one.km !== null)
        .sort((a, b) => a.km - b.km)[0];

    const why = about.builtUpArea
        ? nearest
            ? `Its own built-up area, and ${nearest.km} km from ${nearest.town.name}'s centre.`
            : `Its own built-up area (${about.builtUpArea}).`
        : nearest
            ? `${nearest.km} km from ${nearest.town.name}'s centre.`
            : "No town or city of ours within 10 km.";

    return { kind: "new", name: card.name, why: `A new town: ${card.name}. ${why}` };
}

// One card per name and council, most businesses first and then
// oldest, which is the order mockup 194 lists them in.
export function cardsFrom(
    rows: UnsortedRow[],
    sorted: SortedElsewhere[],
    towns: TownCentre[],
    leadsByKey: Record<string, number> = {},
): ToSortCard[] {
    const byKey = new Map<string, ToSortCard & { about: { builtUpArea: string | null; latitude: number | null; longitude: number | null } }>();

    for (const row of rows) {
        // The cleaned name is what gets matched; the raw one is what
        // they typed and what the card shows.
        const cleaned = cleanTownName(row.town) ?? row.town;
        const key = placeKey(cleaned);

        if (!key) continue;

        const id = `${key}::${row.district_code}`;
        const card = byKey.get(id);

        if (!card) {
            byKey.set(id, {
                name_key: key,
                name: row.town.trim(),
                variants: [],
                district_code: row.district_code,
                district_name: row.district_name,
                businesses: [
                    {
                        name: row.business_name,
                        postcode: row.postcode,
                        moved_from: row.moved_from ?? null,
                    },
                ],
                leads: leadsByKey[id] ?? 0,
                first_seen: row.first_seen,
                suggestion: null,
                elsewhere: null,
                about: {
                    builtUpArea: row.built_up_area,
                    latitude: row.latitude,
                    longitude: row.longitude,
                },
            });
            continue;
        }

        card.businesses.push({
            name: row.business_name,
            postcode: row.postcode,
            moved_from: row.moved_from ?? null,
        });

        if (row.town.trim() !== card.name && !card.variants.includes(row.town.trim())) {
            card.variants.push(row.town.trim());
        }

        if (row.first_seen < card.first_seen) card.first_seen = row.first_seen;
        if (!card.about.builtUpArea) card.about.builtUpArea = row.built_up_area;
    }

    return [...byKey.values()]
        .map(({ about, ...card }) => ({
            ...card,
            suggestion: suggestFor(card, about, sorted, towns),
            // The same name, sorted under a different council: a
            // warning, because it is a separate choice and looks like
            // one already made.
            elsewhere:
                sorted.find(
                    (one) =>
                        one.name_key === card.name_key &&
                        one.district_code !== card.district_code,
                ) ?? null,
        }))
        .sort(
            (a, b) =>
                b.businesses.length - a.businesses.length ||
                a.first_seen.localeCompare(b.first_seen),
        );
}
