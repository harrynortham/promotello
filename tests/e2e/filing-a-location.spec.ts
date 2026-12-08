import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { throwawayBusinesses } from "../throwaway";
import { placeKey } from "@/lib/places/similar";

// How a location gets filed: the whole model from docs/UK-WIDE-SORTING.md,
// case by case, with no browser in it.
//
// It is here rather than in tests/unit because the model lives in the
// database -- file_location(), town_names, place_key() -- and the thing
// worth checking is what the trigger does, not what a copy of it in
// TypeScript would do.
//
// The postcode lookups are written straight into postcode_lookups
// instead of being fetched, so nothing here touches the network and
// nothing here changes when postcodes.io reorganises its wards.
//
// A town is a name somebody sorted. Nothing is made from a council any
// more, so these tests make the city themselves and then sort a name
// into it, which is exactly what an admin does on To sort.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const remember = throwawayBusinesses();

const BRISTOL = "E06000023";
const SOUTH_GLOS = "E06000025";
const SURREY = "X99000009";

const lookups = [
    { postcode: "BS7 8AA", district_code: BRISTOL, district_name: "Bristol", latitude: 51.470761, longitude: -2.593052 },
    // The case the whole model turns on: a BS15 postcode in a different
    // council from the Bristol everybody there would name.
    { postcode: "BS15 1AD", district_code: SOUTH_GLOS, district_name: "South Gloucestershire", latitude: 51.461, longitude: -2.5 },
    // Kingswood again, 150 km away and in another council. Invented, so
    // that a boundary review cannot break this test.
    { postcode: "KT6 4AA", district_code: SURREY, district_name: "Surrey Test", latitude: 51.39, longitude: -0.3 },
];

async function writeLookups(client: SupabaseClient) {
    const { error } = await client.from("postcode_lookups").upsert(
        lookups.map((row) => ({
            ...row,
            country: "GB",
            outcode: row.postcode.split(" ")[0],
            sector: `${row.postcode.split(" ")[0]} ${row.postcode.split(" ")[1][0]}`,
        })),
        { onConflict: "country,postcode" },
    );

    expect(error, error?.message).toBeNull();
}

const made: string[] = [];

async function makeCity(client: SupabaseClient, name: string) {
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;
    const { data, error } = await client
        .from("cities")
        .insert({ name: `${name} ${Date.now()}`, slug })
        .select("id, name")
        .single();

    expect(error, error?.message).toBeNull();
    made.push(data!.id);

    return data!;
}

// What an admin does on To sort. The row and the re-filing, not
// sort_town_name() itself: that function checks auth.uid() against
// platform_admins, and the service role has no uid -- which is the
// gate working, not a problem to route around. Step 5 drives the real
// function through the page, signed in.
async function sortName(
    client: SupabaseClient,
    name: string,
    district: string,
    cityId: string,
    areaId: string | null = null,
) {
    const { error } = await client.from("town_names").upsert(
        {
            country: "GB",
            // The key the database would compute, computed here: if the
            // two rules ever drift, these tests stop finding the row.
            name_key: placeKey(name),
            district_code: district,
            city_id: cityId,
            area_id: areaId,
            example_name: name,
        },
        { onConflict: "country,name_key,district_code" },
    );

    if (error) return error;

    const { error: refiled } = await client.rpc("refile_for_town_name", {
        in_country: "GB",
        in_name_key: placeKey(name),
        in_district_code: district,
    });

    return refiled;
}

async function unsortName(client: SupabaseClient, name: string, district: string) {
    await client
        .from("town_names")
        .delete()
        .eq("country", "GB")
        .eq("name_key", placeKey(name)!)
        .eq("district_code", district);

    const { error } = await client.rpc("refile_for_town_name", {
        in_country: "GB",
        in_name_key: placeKey(name),
        in_district_code: district,
    });

    return error;
}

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
        .select("id, city_id, area_id, city, region, looked_up_at, postal_code")
        .single();

    return { business: business!.id, location: data, error };
}

async function areaName(client: SupabaseClient, areaId: string | null) {
    if (!areaId) return null;

    const { data } = await client.from("areas").select("name").eq("id", areaId).single();

    return data?.name ?? null;
}

test.describe("filing a location", () => {
    test.beforeAll(async () => {
        await writeLookups(admin());
    });

    // Each test sorts its own names in the same three councils, so it
    // starts from nothing sorted. Without this, a test that means "no
    // one has sorted this yet" inherits the one before it.
    // The seed sorts "Bristol" so the sample businesses are filed and
    // Bristol is a town the site shows. Clearing the slate below takes
    // that with it, and a spec that leaves the database different from
    // how it found it breaks the specs after it: with Bristol unsorted
    // its businesses are unfiled, Bristol stops being a shown city,
    // and seo.spec.ts gets a 404 for the city listing's share image.
    //
    // So the rows are kept and put back.
    let seeded: Record<string, unknown>[] = [];

    test.beforeAll(async () => {
        const { data } = await admin()
            .from("town_names")
            .select("*")
            .in("district_code", [BRISTOL, SOUTH_GLOS, SURREY]);

        seeded = data ?? [];
    });

    test.beforeEach(async () => {
        await admin()
            .from("town_names")
            .delete()
            .in("district_code", [BRISTOL, SOUTH_GLOS, SURREY]);
    });

    test.afterAll(async () => {
        const client = admin();

        await client.from("town_names").delete().in("district_code", [BRISTOL, SOUTH_GLOS, SURREY]);
        await client.from("postcode_lookups").delete().eq("postcode", "KT6 4AA");

        for (const id of made) await client.from("cities").delete().eq("id", id);

        // And the seed's own rows back, with the businesses they file.
        // This is the same hook as the delete above on purpose: two
        // afterAll hooks run in the reverse order they were written, so
        // a restore in its own hook was undone by the delete in this
        // one -- which is how Bristol came out of the run unsorted
        // twice.
        if (seeded.length > 0) {
            await client.from("town_names").insert(seeded);

            for (const row of seeded as { country: string; name_key: string; district_code: string }[]) {
                await client.rpc("refile_for_town_name", {
                    in_country: row.country,
                    in_name_key: row.name_key,
                    in_district_code: row.district_code,
                });
            }
        }
    });

    test("a name nobody has sorted leaves the business unsorted, with its own words", async () => {
        const client = admin();
        const { location, error } = await fileALocation(client, {
            postcode: "BS7 8AA",
            town: "Bristol",
            area: "Bishopston",
        });

        expect(error, error?.message).toBeNull();
        // Looked up, so we know where it is -- and unfiled, because
        // nobody has said where "Bristol" belongs in this council.
        expect(location!.looked_up_at).not.toBeNull();
        expect(location!.city_id).toBeNull();
        expect(location!.area_id).toBeNull();
        // Their words, exactly as typed. This is what their page shows.
        expect(location!.city).toBe("Bristol");
        expect(location!.region).toBe("Bishopston");
        expect(location!.postal_code).toBe("BS7 8AA");
    });

    test("once the name is sorted, the next business that types it files itself", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol");

        expect(await sortName(client, "Bristol", BRISTOL, city.id)).toBeNull();

        const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: "Bristol" });

        expect(location!.city_id).toBe(city.id);
    });

    test("the same name typed differently is the same name", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol two");

        await sortName(client, "Bristol", BRISTOL, city.id);

        // Trailing space, wrong case: one name_key, one answer.
        const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: "bristol " });

        expect(location!.city_id).toBe(city.id);
    });

    test("the same name in another council is a different question", async () => {
        const client = admin();
        const city = await makeCity(client, "Kingswood");

        await sortName(client, "Kingswood", SOUTH_GLOS, city.id);

        const near = await fileALocation(client, { postcode: "BS15 1AD", town: "Kingswood" });
        const far = await fileALocation(client, { postcode: "KT6 4AA", town: "Kingswood" });

        expect(near.location!.city_id).toBe(city.id);
        // Kingswood in Surrey is not Kingswood near Bristol, and nobody
        // has sorted it, so it waits.
        expect(far.location!.city_id).toBeNull();
        expect(far.location!.city).toBe("Kingswood");
    });

    test("a name can be sorted as an area of a town", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol three");

        const { data: area } = await client
            .from("areas")
            .insert({ city_id: city.id, name: "Clifton", slug: "clifton" })
            .select("id")
            .single();

        await sortName(client, "Clifton", BRISTOL, city.id, area!.id);

        // Somebody who types their neighbourhood as their town.
        const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: "Clifton" });

        expect(location!.city_id).toBe(city.id);
        expect(location!.area_id).toBe(area!.id);
        // And their page still says Clifton, because that is what they
        // typed.
        expect(location!.city).toBe("Clifton");
    });

    // docs/UK-WIDE-SORTING.md, "Messy town names". None of this is
    // refused and none of it changes what their page shows.
    test("an envelope-shaped town is cleaned before it is matched", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol four");

        await sortName(client, "Bristol", BRISTOL, city.id);

        for (const typed of ["Bristol, UK", "bristol, avon", "Bristol, Avon, UK"]) {
            const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: typed });

            expect(location!.city_id, `${typed} should file`).toBe(city.id);
            // Still their words on the page.
            expect(location!.city).toBe(typed);
        }
    });

    test("a comma'd town files by its last part and takes the one before as the area", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol five");

        await sortName(client, "Bristol", BRISTOL, city.id);

        const { location } = await fileALocation(client, {
            postcode: "BS7 8AA",
            town: "Clifton, Bristol",
        });

        expect(location!.city_id).toBe(city.id);
        expect(await areaName(client, location!.area_id)).toBe("Clifton");
        expect(location!.city).toBe("Clifton, Bristol");
    });

    test("a postcode in the town field leaves nothing to file by", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol six");

        await sortName(client, "Bristol", BRISTOL, city.id);

        const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: "BS7 8NZ" });

        expect(location!.city_id).toBeNull();
        expect(location!.city).toBe("BS7 8NZ");
    });

    test("a comma'd name that matches nothing waits as one name", async () => {
        const client = admin();
        const { location } = await fileALocation(client, {
            postcode: "BS7 8AA",
            town: "The Old Bakehouse, Nowhere",
        });

        expect(location!.city_id).toBeNull();
        expect(location!.city).toBe("The Old Bakehouse, Nowhere");
    });

    test("a postcode nobody has looked up yet is saved as typed and filed later", async () => {
        const client = admin();
        const { location, error } = await fileALocation(client, {
            postcode: "LS6 1AA",
            town: "Leeds",
        });

        expect(error, error?.message).toBeNull();
        expect(location!.looked_up_at).toBeNull();
        expect(location!.city_id).toBeNull();
        expect(location!.city).toBe("Leeds");
    });

    test("Northern Ireland is refused, by postcode and not by name", async () => {
        const client = admin();
        const { error } = await fileALocation(client, { postcode: "BT1 1AA", town: "Belfast" });

        expect(error).not.toBeNull();
        expect(error!.message).toContain("Northern Ireland");
    });

    // The promise the live backfill rests on: sorting a name moves the
    // businesses that already typed it, and unsorting puts them back.
    // That is the same mechanism the migration uses to keep every
    // business where it is, so it is worth proving here rather than
    // only on the day it ships.
    test("sorting a name moves what already typed it, and unsorting lets it go", async () => {
        const client = admin();
        const city = await makeCity(client, "Bristol seven");

        // Filed before anybody sorted anything.
        const { location } = await fileALocation(client, { postcode: "BS7 8AA", town: "Bristol" });

        expect(location!.city_id).toBeNull();

        await sortName(client, "Bristol", BRISTOL, city.id);

        const after = await client
            .from("business_locations")
            .select("city_id")
            .eq("id", location!.id)
            .single();

        expect(after.data!.city_id, "sorting refiles what was waiting").toBe(city.id);

        const error = await unsortName(client, "Bristol", BRISTOL);

        expect(error, error?.message).toBeNull();

        const back = await client
            .from("business_locations")
            .select("city_id")
            .eq("id", location!.id)
            .single();

        expect(back.data!.city_id, "unsorting puts it back on To sort").toBeNull();
    });
});
