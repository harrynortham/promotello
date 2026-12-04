import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { throwawayBusinesses } from "../throwaway";

// How a location gets filed: the whole model from docs/MULTI-CITY.md, case
// by case, with no browser in it.
//
// It is here rather than in tests/unit because the model lives in the
// database -- file_location(), city_for_district(), area_for_city() -- and
// the thing worth checking is what the trigger does, not what a copy of it
// in TypeScript would do.
//
// The postcode lookups are written straight into postcode_lookups instead
// of being fetched, so nothing here touches the network and nothing here
// changes when postcodes.io reorganises its wards. Four of them are the
// real answers, saved in tests/fixtures/postcodes-io/; the last two are
// invented, because two councils whose names collide is a case that needs
// making.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const remember = throwawayBusinesses();

// Councils, as postcodes.io reports them and the adapter cleans them.
const lookups = [
    { postcode: "BS7 8AA", district_code: "E06000023", district_name: "Bristol", latitude: 51.470761, longitude: -2.593052, ward: "Ashley" },
    // The case the whole model turns on: a BS15 postcode in a different
    // council from the Bristol everybody there would name.
    { postcode: "BS15 1AD", district_code: "E06000025", district_name: "South Gloucestershire", latitude: 51.4625, longitude: -2.5078, ward: "Kingswood" },
    { postcode: "BS31 1AA", district_code: "E06000022", district_name: "Bath and North East Somerset", latitude: 51.411183, longitude: -2.497899, ward: "Keynsham South" },
    { postcode: "LS6 1AA", district_code: "E08000035", district_name: "Leeds", latitude: 53.817875, longitude: -1.574508, ward: "Headingley & Hyde Park" },
    // Two councils that clean to the same name. Invented: a real pair
    // would tie this test to a boundary review. Far apart on purpose, so
    // that the second business naming "Samefield" is not simply the first
    // city being near enough to believe -- which is a different rule, and
    // is what happened when these were 29km apart.
    { postcode: "ZE1 0AA", district_code: "X99000001", district_name: "Samefield", latitude: 60.1538, longitude: -1.1446, ward: "North" },
    { postcode: "ZE2 9AA", district_code: "X99000002", district_name: "Samefield", latitude: 58.6, longitude: -3.1, ward: "South" },
];

async function writeLookups(client: SupabaseClient) {
    const { error } = await client.from("postcode_lookups").upsert(
        lookups.map((row) => ({ ...row, country: "GB", outcode: row.postcode.split(" ")[0], sector: `${row.postcode.split(" ")[0]} ${row.postcode.split(" ")[1][0]}`, time_zone: "Europe/London" })),
        { onConflict: "country,postcode" },
    );

    expect(error, error?.message).toBeNull();
}

// A business with one location, typed the way a form sends it: a street, a
// town, an area and a postcode, and nothing about cities or ids.
async function fileALocation(
    client: SupabaseClient,
    { postcode, town, area }: { postcode: string; town: string; area?: string },
) {
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const { data: business, error: madeIt } = await client
        .from("businesses")
        .insert({
            name: `E2E Filing ${stamp}`,
            slug: `e2e-filing-${stamp}`,
            // Required, and nothing here is about categories.
            category: "Cafés & coffee",
            approval_status: "pending",
        })
        .select("id")
        .single();

    expect(madeIt, madeIt?.message).toBeNull();
    remember(business!.id);

    const { data, error } = await client
        .from("business_locations")
        .insert({
            business_id: business!.id,
            name: "Main location",
            address_line_1: "1 Test Street",
            city: town,
            region: area ?? null,
            postal_code: postcode,
        })
        .select("city_id, area_id, city, region, town_as_given, looked_up_at, postal_code, time_zone")
        .single();

    return { business: business!.id, location: data, error };
}

async function cityOf(client: SupabaseClient, cityId: string | null) {
    if (!cityId) return null;

    const { data } = await client.from("cities").select("name, slug, aliases, latitude").eq("id", cityId).single();

    return data;
}

// A city made by one of these tests outlives the business that made it,
// because deleting a business does not delete the city it joined -- nor
// should it, in the product. So the cities this run made are taken back
// out, but only while nothing is in them: a council that a real business
// has since joined is left exactly as it is.
async function removeTheCitiesThisMade(client: SupabaseClient) {
    const { data: districts } = await client
        .from("city_districts")
        .select("city_id, district_code")
        .in("district_code", lookups.map((row) => row.district_code));

    for (const district of districts ?? []) {
        const [{ count: locations }, { count: leads }] = await Promise.all([
            client
                .from("business_locations")
                .select("id", { count: "exact", head: true })
                .eq("city_id", district.city_id),
            client.from("leads").select("id", { count: "exact", head: true }).eq("city_id", district.city_id),
        ]);

        // Areas and councils cascade with the city.
        if (!locations && !leads) {
            await client.from("cities").delete().eq("id", district.city_id);
        }
    }

    // The two invented councils, which are not real answers and should not
    // sit in the cache pretending to be.
    await client
        .from("postcode_lookups")
        .delete()
        .in("postcode", ["ZE1 0AA", "ZE2 9AA"]);
}

test.describe("filing a location", () => {
    test.beforeAll(async () => {
        await writeLookups(admin());
    });

    test.afterAll(async () => {
        await removeTheCitiesThisMade(admin());
    });

    test("a postcode makes the city its council is, named after the council", async () => {
        const client = admin();
        const { location, error } = await fileALocation(client, {
            postcode: "BS7 8AA",
            town: "Bristol",
            area: "Bishopston",
        });

        expect(error, error?.message).toBeNull();
        expect(location!.looked_up_at).not.toBeNull();

        const city = await cityOf(client, location!.city_id);

        expect(city!.name).toBe("Bristol");
        expect(city!.slug).toBe("bristol");
        // The city's centre comes from the first business filed there.
        expect(city!.latitude).not.toBeNull();
        // city and region keep holding the names, as they always have.
        expect(location!.city).toBe("Bristol");
        expect(location!.region).toBe("Bishopston");
        expect(location!.town_as_given).toBeNull();
        // Typed lower case with no space, written the way people write it.
        expect(location!.postal_code).toBe("BS7 8AA");
    });

    test("a Keynsham postcode makes Bath and North East Somerset, not Bath", async () => {
        const client = admin();
        const { location } = await fileALocation(client, { postcode: "BS31 1AA", town: "Keynsham" });
        const city = await cityOf(client, location!.city_id);

        // The council's name, which the cities page is where somebody
        // shortens to Bath.
        expect(city!.name).toBe("Bath and North East Somerset");
        // And "Keynsham" was their own word for it, so it is kept.
        expect(location!.town_as_given).toBe("Keynsham");
    });

    test("a Kingswood business that says Bristol is filed under Bristol", async () => {
        const client = admin();
        // Bristol has to exist for them to be able to name it.
        await fileALocation(client, { postcode: "BS7 8AA", town: "Bristol" });

        const { location } = await fileALocation(client, {
            postcode: "BS15 1AD",
            town: "Bristol",
            area: "Kingswood",
        });

        const city = await cityOf(client, location!.city_id);

        // Their postcode's council is South Gloucestershire. They said
        // Bristol, Bristol is 8km away, and they are right about where
        // they are.
        expect(city!.name).toBe("Bristol");
        expect(location!.town_as_given).toBeNull();
        expect(location!.region).toBe("Kingswood");
    });

    test("the same postcode that says Kingswood is filed under its council and keeps its words", async () => {
        const client = admin();
        const { location } = await fileALocation(client, { postcode: "BS15 1AD", town: "Kingswood" });
        const city = await cityOf(client, location!.city_id);

        expect(city!.name).toBe("South Gloucestershire");
        expect(location!.town_as_given).toBe("Kingswood");
        // The city column is the city's name; their own word is beside it.
        expect(location!.city).toBe("South Gloucestershire");
    });

    test("a Leeds business that says Bristol is filed under Leeds", async () => {
        const client = admin();
        await fileALocation(client, { postcode: "BS7 8AA", town: "Bristol" });

        const { location } = await fileALocation(client, { postcode: "LS6 1AA", town: "Bristol" });
        const city = await cityOf(client, location!.city_id);

        // 270km is not a business knowing its own town, so the postcode
        // wins -- and they are not told they are wrong.
        expect(city!.name).toBe("Leeds");
        expect(location!.town_as_given).toBe("Bristol");
    });

    test("an area a business types is made, and the next one that means it is reused", async () => {
        const client = admin();

        const first = await fileALocation(client, { postcode: "LS6 1AA", town: "Leeds", area: "Headingley" });
        expect(first.location!.region).toBe("Headingley");

        // Spacing and case are not differences.
        const second = await fileALocation(client, { postcode: "LS6 1AA", town: "Leeds", area: "  headingley " });

        expect(second.location!.area_id).toBe(first.location!.area_id);
        // And the area keeps the name the first business gave it.
        expect(second.location!.region).toBe("Headingley");
    });

    test("a location with no area has no area", async () => {
        const client = admin();
        const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: "Bristol" });

        expect(location!.area_id).toBeNull();
        expect(location!.region).toBeNull();
    });

    test("a city's old name still matches what a business types", async () => {
        const client = admin();
        const { location: first } = await fileALocation(client, { postcode: "BS31 1AA", town: "Keynsham" });

        // Renamed the way the cities page renames: the old name becomes an
        // alias.
        const { error: renamed } = await client
            .from("cities")
            .update({ name: "Bath", aliases: ["Bath and North East Somerset"] })
            .eq("id", first!.city_id!);

        expect(renamed, renamed?.message).toBeNull();

        try {
            const { location } = await fileALocation(client, {
                postcode: "BS31 1AA",
                town: "Bath and North East Somerset",
            });

            expect(location!.city_id).toBe(first!.city_id);
            expect(location!.city).toBe("Bath");
            // They named the city, by a name it answers to, so there is
            // nothing of theirs to keep.
            expect(location!.town_as_given).toBeNull();
        } finally {
            await client
                .from("cities")
                .update({ name: "Bath and North East Somerset", aliases: [] })
                .eq("id", first!.city_id!);
        }
    });

    test("two councils with the same name get two cities and two slugs", async () => {
        const client = admin();

        const first = await fileALocation(client, { postcode: "ZE1 0AA", town: "Samefield" });
        const second = await fileALocation(client, { postcode: "ZE2 9AA", town: "Samefield" });

        const one = await cityOf(client, first.location!.city_id);
        const two = await cityOf(client, second.location!.city_id);

        expect(first.location!.city_id).not.toBe(second.location!.city_id);
        expect(one!.name).toBe("Samefield");
        expect(two!.name).toBe("Samefield");
        expect(new Set([one!.slug, two!.slug]).size).toBe(2);
        expect([one!.slug, two!.slug].sort()).toEqual(["samefield", "samefield-2"]);

        // The second business named "Samefield", the nearer one is 200km
        // away so it was not believed, and the council it is actually in
        // is also called Samefield -- so there is still nothing of theirs
        // to keep.
        expect(second.location!.town_as_given).toBeNull();
    });

    test("a postcode nobody has looked up is saved, not refused", async () => {
        const client = admin();
        // A real postcode shape that is not in postcode_lookups: this is
        // what an outage, or a postcode too new for the service, looks like.
        const { location, error } = await fileALocation(client, {
            postcode: "EX1 1AA",
            town: "Exeter",
            area: "St Davids",
        });

        expect(error, error?.message).toBeNull();
        expect(location!.looked_up_at).toBeNull();
        expect(location!.city_id).toBeNull();
        expect(location!.area_id).toBeNull();
        // Their own words, kept exactly, which is what their page shows.
        expect(location!.city).toBe("Exeter");
        expect(location!.region).toBe("St Davids");
    });

    test("a postcode that isn't a postcode is refused", async () => {
        const { error } = await fileALocation(admin(), { postcode: "BS7", town: "Bristol" });

        expect(error?.message).toContain("Enter a full postcode");
    });

    test("a Northern Ireland postcode is refused by name", async () => {
        const { error } = await fileALocation(admin(), { postcode: "BT1 1AA", town: "Belfast" });

        // Not "your area", and not a shrug: the place is named, because
        // the reason is a licence and not a mistake they made.
        expect(error?.message).toBe("Promotello isn't in Northern Ireland yet.");
    });
});
