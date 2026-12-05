import type { SupabaseClient } from "@supabase/supabase-js";

import {
    cardsFrom,
    type SortedElsewhere,
    type ToSortCard,
    type TownCentre,
    type UnsortedRow,
} from "@/lib/to-sort";

// Reading the names nobody has placed yet.
//
// One function, used by the To sort page, by the count beside "Towns
// and cities" in the nav, and by the line on Today -- so the three can
// never disagree about how many there are. Everything that decides
// what a card says is in lib/to-sort.ts, with no database in it.
//
// The lookup is joined here rather than in SQL: business_locations
// matches postcode_lookups on country and postcode, which is not a
// foreign key, so it is two reads and a join.

export async function readToSort(supabase: SupabaseClient): Promise<ToSortCard[]> {
    const { data: locations } = await supabase
        .from("business_locations")
        .select("business_id, city, postal_code, country_code, created_at, businesses ( name )")
        .is("city_id", null)
        .not("city", "is", null);

    const waiting = (locations ?? []).filter((row) => (row.city ?? "").trim());

    if (waiting.length === 0) return [];

    const postcodes = [...new Set(waiting.map((row) => row.postal_code).filter(Boolean))];

    const [{ data: lookups }, { data: names }, { data: cities }, { data: moved }] = await Promise.all([
        supabase
            .from("postcode_lookups")
            .select("postcode, district_code, district_name, built_up_area, latitude, longitude")
            .in("postcode", postcodes as string[]),
        supabase
            .from("town_names")
            .select(
                "name_key, example_name, district_code, city_id, area_id, cities ( name ), areas ( name )",
            ),
        supabase.from("cities").select("id, name, latitude, longitude"),
        // Where a business was filed before its own edit took it off
        // the list (20270519090000). Most have never been filed, so
        // most are not in here.
        supabase.rpc("moved_from_for_unsorted"),
    ]);

    const byPostcode = new Map((lookups ?? []).map((row) => [row.postcode, row]));
    const cameFrom = new Map(
        ((moved ?? []) as { business_id: string; from_city: string }[]).map((row) => [
            row.business_id,
            row.from_city,
        ]),
    );

    // A name with no lookup yet is not on this list: nobody can decide
    // where it belongs without knowing which council it is in, and the
    // nightly catch-up is already going to fetch it.
    const rows: UnsortedRow[] = waiting.flatMap((row) => {
        const look = byPostcode.get(row.postal_code);

        if (!look) return [];

        const business = Array.isArray(row.businesses) ? row.businesses[0] : row.businesses;

        return [
            {
                town: row.city as string,
                district_code: look.district_code,
                district_name: look.district_name,
                built_up_area: look.built_up_area,
                travel_to_work_area: null,
                latitude: look.latitude,
                longitude: look.longitude,
                business_name: (business as { name?: string } | null)?.name ?? "A business",
                postcode: row.postal_code,
                first_seen: row.created_at,
                moved_from: cameFrom.get(row.business_id) ?? null,
            },
        ];
    });

    const districtOf = new Map((lookups ?? []).map((row) => [row.district_code, row.district_name]));

    const sorted: SortedElsewhere[] = (names ?? []).map((row) => {
        const city = Array.isArray(row.cities) ? row.cities[0] : row.cities;
        const area = Array.isArray(row.areas) ? row.areas[0] : row.areas;

        return {
            name_key: row.name_key,
            example_name: row.example_name,
            district_code: row.district_code,
            district_name: districtOf.get(row.district_code) ?? row.district_code,
            city_id: row.city_id,
            city_name: (city as { name?: string } | null)?.name ?? "",
            area_id: row.area_id,
            area_name: (area as { name?: string } | null)?.name ?? null,
            built_up_area: null,
        };
    });

    const towns: TownCentre[] = (cities ?? []).map((row) => ({
        city_id: row.id,
        name: row.name,
        latitude: row.latitude,
        longitude: row.longitude,
    }));

    return cardsFrom(rows, sorted, towns);
}

// What the nav badge and the Today line say. The same read, so the two
// numbers are the same number.
export async function countToSort(supabase: SupabaseClient) {
    const cards = await readToSort(supabase);

    const oldest = cards
        .map((card) => card.first_seen)
        .sort()
        .at(0);

    return { count: cards.length, oldest: oldest ?? null };
}

// "oldest 3 days", as Today says it.
export function ageInDays(since: string | null, now = new Date()) {
    if (!since) return null;

    const days = Math.floor((now.getTime() - new Date(since).getTime()) / 86_400_000);

    return days < 0 ? 0 : days;
}
