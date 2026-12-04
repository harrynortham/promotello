import { createPublicClient } from "@/utils/supabase/public";

export type CityOption = {
    id: string;
    slug: string;
    name: string;
    areas: { id: string; name: string }[];
};

// Every city and its areas, for location forms and for admin pages that
// filter by city.
//
// No "live" filter and no postcode districts: a city exists because a
// business is there, and the postcode decides which city a location is
// filed under rather than a list of outward codes (20270508090000). The
// address form uses this for area suggestions; the town itself is typed.
export async function getCityOptions(): Promise<CityOption[]> {
    const { data } = await createPublicClient()
        .from("cities")
        .select("id, slug, name, areas ( id, name )")
        .order("name");

    return (data ?? []).map((city) => ({
        id: city.id,
        slug: city.slug,
        name: city.name,
        areas: (city.areas ?? [])
            .map(({ id, name }) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
    }));
}
