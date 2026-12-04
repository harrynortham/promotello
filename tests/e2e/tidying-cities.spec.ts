import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";

import { BUSINESS_AUTH, STATE_PATH } from "../global-setup";

// The cities page's own work: renaming, merging, splitting, and what to do
// about a business that says it is somewhere else (mockups 188 to 190).
//
// Driven through the functions rather than the page, because that is where
// the rules are -- each one is security definer, checks the admin itself,
// writes the audit log and re-files what moved -- and because a page can
// only ever be as right as they are.
//
// Everything happens in two invented councils, so no real city is touched
// and the run can take itself back out again. The postcodes are made up
// too: filed by hand into postcode_lookups, as a lookup would.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

// Two councils, far enough apart that naming one from the other is never
// believed (the 30km rule), and two postcodes in the first so a sector can
// hold more than one business.
const lookups = [
    { postcode: "ZE1 0AA", district_code: "X99000011", district_name: "Northfield", latitude: 60.15, longitude: -1.14 },
    { postcode: "ZE1 0AB", district_code: "X99000011", district_name: "Northfield", latitude: 60.15, longitude: -1.15 },
    { postcode: "ZE2 9AA", district_code: "X99000012", district_name: "Southfield", latitude: 58.6, longitude: -3.1 },
];

async function seedLookups(client: SupabaseClient) {
    const { error } = await client.from("postcode_lookups").upsert(
        lookups.map((row) => ({
            ...row,
            country: "GB",
            outcode: row.postcode.split(" ")[0],
            sector: `${row.postcode.split(" ")[0]} ${row.postcode.split(" ")[1][0]}`,
            ward: "Test",
            time_zone: "Europe/London",
        })),
        { onConflict: "country,postcode" },
    );

    expect(error, error?.message).toBeNull();
}

const made: string[] = [];

async function business(
    client: SupabaseClient,
    { postcode, town, area }: { postcode: string; town: string; area?: string },
) {
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const { data, error } = await client
        .from("businesses")
        .insert({
            name: `E2E Tidying ${stamp}`,
            slug: `e2e-tidying-${stamp}`,
            category: "Cafés & coffee",
            approval_status: "approved",
        })
        .select("id")
        .single();

    expect(error, error?.message).toBeNull();
    made.push(data!.id);

    const { error: located } = await client.from("business_locations").insert({
        business_id: data!.id,
        name: "Main location",
        address_line_1: "1 Test Street",
        city: town,
        region: area ?? null,
        postal_code: postcode,
    });

    expect(located, located?.message).toBeNull();

    return data!.id;
}

async function cityNamed(client: SupabaseClient, name: string) {
    const { data } = await client
        .from("cities")
        .select("id, name, slug, aliases, slug_history, hidden, reviewed_at")
        .eq("name", name)
        .maybeSingle();

    return data;
}

// The admin's own session, because every function here asks
// is_platform_admin() and the service role has no auth.uid() to ask about.
async function asAdmin() {
    const { businessEmail, testPassword, businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await admin().from("platform_admins").upsert({ user_id: businessUserId }, { onConflict: "user_id" });

    const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const { error } = await client.auth.signInWithPassword({ email: businessEmail, password: testPassword });

    expect(error, error?.message).toBeNull();

    return { client, businessUserId };
}

test.describe("tidying a city", () => {
    test.beforeAll(async () => {
        await seedLookups(admin());
    });

    test.afterEach(async () => {
        const client = admin();

        if (made.length > 0) {
            await client.from("businesses").delete().in("id", made);
            made.length = 0;
        }

        // The cities these made, while nothing is in them.
        const { data: districts } = await client
            .from("city_districts")
            .select("city_id")
            .in("district_code", ["X99000011", "X99000012"]);

        for (const district of districts ?? []) {
            const { count } = await client
                .from("business_locations")
                .select("id", { count: "exact", head: true })
                .eq("city_id", district.city_id);

            if (!count) await client.from("cities").delete().eq("id", district.city_id);
        }
    });

    test.afterAll(async () => {
        const client = admin();
        await client.from("postcode_lookups").delete().in("postcode", lookups.map((row) => row.postcode));

        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        await client.from("platform_admins").delete().eq("user_id", businessUserId);
    });

    test("renaming keeps the old name matching and the old address working", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield", area: "High Street" });

        const before = await cityNamed(admin(), "Northfield");

        expect(before).not.toBeNull();

        const { error } = await client.rpc("rename_city", {
            for_city_id: before!.id,
            new_name: "Northtown",
            new_slug: null,
        });

        expect(error, error?.message).toBeNull();

        const after = await cityNamed(admin(), "Northtown");

        expect(after!.slug).toBe("northtown");
        // The old name still matches what a business types.
        expect(after!.aliases).toContain("Northfield");
        // And the old address still finds it, which is what a poster has
        // printed on it.
        expect(after!.slug_history).toContain("northfield");

        // Their location followed the rename: the city column holds the
        // name, so it had to be re-filed.
        const { data: location } = await admin()
            .from("business_locations")
            .select("city")
            .eq("city_id", after!.id)
            .limit(1)
            .single();

        expect(location!.city).toBe("Northtown");

        // A business that types the old name is still filed here.
        await business(admin(), { postcode: "ZE1 0AB", town: "Northfield" });

        const { data: second } = await admin()
            .from("business_locations")
            .select("city_id, town_as_given")
            .eq("postal_code", "ZE1 0AB")
            .limit(1)
            .single();

        expect(second!.city_id).toBe(after!.id);
        expect(second!.town_as_given).toBeNull();

        // It is written down.
        const { data: logged } = await admin()
            .from("audit_logs")
            .select("action, metadata")
            .eq("entity_id", after!.id)
            .eq("action", "city_renamed")
            .limit(1)
            .single();

        expect(logged!.metadata).toMatchObject({ from: "Northfield", to: "Northtown" });
    });

    test("merging two cities moves everything and says how much first", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield", area: "High Street" });
        await business(admin(), { postcode: "ZE2 9AA", town: "Southfield", area: "High Street" });

        const north = await cityNamed(admin(), "Northfield");
        const south = await cityNamed(admin(), "Southfield");

        // The preview comes before anything moves, and is what the page
        // shows (mockup 190).
        const { data: preview, error: previewed } = await client
            .rpc("merge_city_preview", { from_city_id: south!.id, into_city_id: north!.id })
            .maybeSingle<{ businesses: number; areas_joining: number; areas_merging: number; from_slug: string }>();

        expect(previewed, previewed?.message).toBeNull();
        expect(Number(preview!.businesses)).toBe(1);
        // Both have a High Street, so the two become one rather than two.
        expect(Number(preview!.areas_merging)).toBe(1);
        expect(Number(preview!.areas_joining)).toBe(0);
        expect(preview!.from_slug).toBe("southfield");

        const { error } = await client.rpc("merge_city_into", {
            from_city_id: south!.id,
            into_city_id: north!.id,
        });

        expect(error, error?.message).toBeNull();

        // Southfield has gone, its name answers to Northfield, and its
        // address redirects.
        expect(await cityNamed(admin(), "Southfield")).toBeNull();

        const kept = await cityNamed(admin(), "Northfield");

        expect(kept!.aliases).toContain("Southfield");
        expect(kept!.slug_history).toContain("southfield");

        // Both businesses are in it, and there is one High Street.
        const { count: businesses } = await admin()
            .from("business_locations")
            .select("id", { count: "exact", head: true })
            .eq("city_id", kept!.id);

        expect(businesses).toBe(2);

        const { data: areas } = await admin().from("areas").select("name").eq("city_id", kept!.id);

        expect(areas!.filter((area) => area.name === "High Street")).toHaveLength(1);

        // Both councils are now this city's.
        const { count: councils } = await admin()
            .from("city_districts")
            .select("district_code", { count: "exact", head: true })
            .eq("city_id", kept!.id);

        expect(councils).toBe(2);
    });

    test("a council can be given its own city back", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield" });
        await business(admin(), { postcode: "ZE2 9AA", town: "Southfield" });

        const north = await cityNamed(admin(), "Northfield");
        const south = await cityNamed(admin(), "Southfield");

        await client.rpc("merge_city_into", { from_city_id: south!.id, into_city_id: north!.id });

        const { data: preview } = await client
            .rpc("split_council_preview", { in_country: "GB", in_district_code: "X99000012" })
            .maybeSingle<{ businesses: number; district_name: string }>();

        expect(Number(preview!.businesses)).toBe(1);
        expect(preview!.district_name).toBe("Southfield");

        const { error } = await client.rpc("split_council_out", {
            in_country: "GB",
            in_district_code: "X99000012",
        });

        expect(error, error?.message).toBeNull();

        const back = await cityNamed(admin(), "Southfield");

        expect(back).not.toBeNull();

        const { data: location } = await admin()
            .from("business_locations")
            .select("city, city_id")
            .eq("postal_code", "ZE2 9AA")
            .limit(1)
            .single();

        expect(location!.city_id).toBe(back!.id);
        expect(location!.city).toBe("Southfield");
    });

    test("the only council in a city cannot be split out", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield" });

        const { error } = await client.rpc("split_council_out", {
            in_country: "GB",
            in_district_code: "X99000011",
        });

        expect(error?.message).toContain("only council in this city");
    });

    test("two areas a letter apart become one, and the old spelling still finds it", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield", area: "Larkhall" });
        await business(admin(), { postcode: "ZE1 0AB", town: "Northfield", area: "Larkhal" });

        const city = await cityNamed(admin(), "Northfield");

        const { data: areas } = await admin()
            .from("areas")
            .select("id, name")
            .eq("city_id", city!.id)
            .order("name");

        const wrong = areas!.find((area) => area.name === "Larkhal")!;
        const right = areas!.find((area) => area.name === "Larkhall")!;

        const { data: preview } = await client
            .rpc("merge_area_preview", { from_area_id: wrong.id, into_area_id: right.id })
            .maybeSingle<{ businesses: number }>();

        expect(Number(preview!.businesses)).toBe(1);

        const { error } = await client.rpc("merge_area_into", {
            from_area_id: wrong.id,
            into_area_id: right.id,
        });

        expect(error, error?.message).toBeNull();

        const { data: left } = await admin()
            .from("areas")
            .select("name, aliases")
            .eq("city_id", city!.id);

        expect(left).toHaveLength(1);
        expect(left![0].name).toBe("Larkhall");
        // The business that typed "Larkhal" will type it again, and it has
        // to find this area when they do.
        expect(left![0].aliases).toContain("Larkhal");

        // Both businesses are in the one area, and both read Larkhall.
        const { data: both } = await admin()
            .from("business_locations")
            .select("region")
            .eq("area_id", right.id);

        expect(both).toHaveLength(2);
        expect(both!.every((row) => row.region === "Larkhall")).toBe(true);
    });

    test("a business that says it is somewhere else: made an area", async () => {
        const { client } = await asAdmin();

        // Filed under Northfield by its postcode, having typed Kingswood.
        await business(admin(), { postcode: "ZE1 0AA", town: "Kingswood" });

        const city = await cityNamed(admin(), "Northfield");

        const { data: groups } = await client.rpc("says_its_in", { for_city_id: city!.id });

        expect(groups).toHaveLength(1);
        expect(groups![0].town).toBe("Kingswood");
        expect(Number(groups![0].businesses)).toBe(1);
        // One business, and it is the only one here, so renaming the city
        // to what it says is offered.
        expect(groups![0].every_business_here).toBe(true);
        expect(groups![0].is_already_an_area).toBe(false);

        const { error } = await client.rpc("make_town_an_area", {
            for_city_id: city!.id,
            said: "Kingswood",
        });

        expect(error, error?.message).toBeNull();

        const { data: location } = await admin()
            .from("business_locations")
            .select("city, region, town_as_given")
            .eq("postal_code", "ZE1 0AA")
            .limit(1)
            .single();

        expect(location!.region).toBe("Kingswood");
        // Their own words are gone, because the area says it now.
        expect(location!.town_as_given).toBeNull();
        expect(location!.city).toBe("Northfield");

        const { data: after } = await client.rpc("says_its_in", { for_city_id: city!.id });

        expect(after).toHaveLength(0);
    });

    test("a business that says it is somewhere else: left alone", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Kingswood" });

        const city = await cityNamed(admin(), "Northfield");

        const { error } = await client.rpc("keep_town_as_given", {
            for_city_id: city!.id,
            said: "Kingswood",
        });

        expect(error, error?.message).toBeNull();

        const { data: location } = await admin()
            .from("business_locations")
            .select("town_as_given, says_its_in_dismissed_at")
            .eq("postal_code", "ZE1 0AA")
            .limit(1)
            .single();

        // They keep showing their own words; the group leaves the list.
        expect(location!.town_as_given).toBe("Kingswood");
        expect(location!.says_its_in_dismissed_at).not.toBeNull();

        const { data: after } = await client.rpc("says_its_in", { for_city_id: city!.id });

        expect(after).toHaveLength(0);
    });

    test("a business that says it is somewhere else: the city takes its name", async () => {
        const { client } = await asAdmin();

        await business(admin(), { postcode: "ZE1 0AA", town: "Kingswood" });

        const city = await cityNamed(admin(), "Northfield");

        const { error } = await client.rpc("rename_city", {
            for_city_id: city!.id,
            new_name: "Kingswood",
            new_slug: null,
        });

        expect(error, error?.message).toBeNull();

        const { data: location } = await admin()
            .from("business_locations")
            .select("city, town_as_given")
            .eq("postal_code", "ZE1 0AA")
            .limit(1)
            .single();

        expect(location!.city).toBe("Kingswood");
        // Nothing of theirs left to keep: the city is called what they said.
        expect(location!.town_as_given).toBeNull();
    });

    test("hiding a city takes it off the site and leaves the businesses alone", async () => {
        const { client } = await asAdmin();

        const id = await business(admin(), { postcode: "ZE1 0AA", town: "Northfield" });
        const city = await cityNamed(admin(), "Northfield");

        const { data: shownBefore } = await admin().from("shown_cities").select("id").eq("id", city!.id);

        expect(shownBefore).toHaveLength(1);

        const { error } = await client.rpc("hide_city", { for_city_id: city!.id, reason: "A test" });

        expect(error, error?.message).toBeNull();

        const { data: shownAfter } = await admin().from("shown_cities").select("id").eq("id", city!.id);

        expect(shownAfter).toHaveLength(0);

        // The business is untouched: hiding a city is about what we
        // advertise, never about who may be here.
        const { data: still } = await admin()
            .from("businesses")
            .select("approval_status, closed_at")
            .eq("id", id)
            .single();

        expect(still!.approval_status).toBe("approved");
        expect(still!.closed_at).toBeNull();

        await client.rpc("show_city", { for_city_id: city!.id });
    });

    test("none of it can be done by somebody who isn't a platform admin", async () => {
        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield" });

        const city = await cityNamed(admin(), "Northfield");

        const { businessEmail, testPassword, businessUserId } = JSON.parse(
            fs.readFileSync(STATE_PATH, "utf8"),
        );

        await admin().from("platform_admins").delete().eq("user_id", businessUserId);

        const client = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } },
        );

        await client.auth.signInWithPassword({ email: businessEmail, password: testPassword });

        for (const [name, args] of [
            ["rename_city", { for_city_id: city!.id, new_name: "Nope", new_slug: null }],
            ["hide_city", { for_city_id: city!.id, reason: "Nope" }],
            ["mark_city_reviewed", { for_city_id: city!.id }],
            ["refile_locations", { unfiled_only: false }],
        ] as const) {
            const { error } = await client.rpc(name, args);

            expect(error?.message, name).toContain("Admin access is required");
        }

        // And it really is still called what it was.
        expect((await cityNamed(admin(), "Northfield"))!.name).toBe("Northfield");
    });
});

// The page itself, lightly: that it renders, that the numbers on it are the
// ones the functions give, and that the postcode check answers. The rules
// are tested above; this is about the page being wired to them.
test.describe("the cities page", () => {
    test.use({ storageState: BUSINESS_AUTH });

    test.beforeAll(async () => {
        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        await admin().from("platform_admins").upsert({ user_id: businessUserId }, { onConflict: "user_id" });
    });

    test.afterAll(async () => {
        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        await admin().from("platform_admins").delete().eq("user_id", businessUserId);
    });

    test("lists the cities, and the postcode check says where one goes", async ({ page }) => {
        await page.goto("/admin/cities");

        await expect(page.getByRole("heading", { name: "Cities and areas", level: 1 })).toBeVisible();
        await expect(page.getByText(/Nothing on this page can stop a business joining/)).toBeVisible();

        // Bristol is in the sample data, so it is always here.
        await expect(page.getByRole("link", { name: "Bristol", exact: true })).toBeVisible();

        await page.locator("#check-postcode").fill("BS7 8AE");
        await page.getByRole("button", { name: "Check" }).click();

        await expect(page.getByText(/BS7 8AE lands in/)).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText(/council Bristol \(E06000023\) belongs to it/)).toBeVisible();
    });

    test("a city's own page shows its councils, areas and what it is called", async ({ page }) => {
        await page.goto("/admin/cities/bristol");

        await expect(page.getByRole("heading", { name: "Bristol", level: 1 })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Councils in this city" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Says it's in" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Areas" })).toBeVisible();

        // Its one council, and so it cannot be split out.
        await expect(page.getByText("E06000023")).toBeVisible();
        await expect(page.getByText(/only council here/)).toBeVisible();

        // The name is editable, and saving is off until something changes.
        await expect(page.locator("#city-name")).toHaveValue("Bristol");
        await expect(page.getByRole("button", { name: "Save name" })).toBeDisabled();

        await page.locator("#city-name").fill("Bristol!");
        await expect(page.getByText(/The old address will keep working/)).toBeVisible();
        await expect(page.getByRole("button", { name: "Save name" })).toBeEnabled();
    });
});
