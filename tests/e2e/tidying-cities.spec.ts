import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";

import { placeKey } from "../../lib/places/similar";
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

// A town, and the name sorted into it. Nothing makes a town on its own
// any more (20270513090000), so a test that wants a business filed
// somewhere has to do what the admin does: make the town, sort the
// name, and then the business files itself when it saves.
async function townSorted(
    client: SupabaseClient,
    { name, typed, district }: { name: string; typed: string; district: string },
) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const { data: city, error } = await admin()
        .from("cities")
        .insert({ name, slug })
        .select("id, name, slug")
        .single();

    expect(error, error?.message).toBeNull();

    const { error: sorted } = await client.rpc("sort_town_name", {
        in_country: "GB",
        in_name_key: placeKey(typed),
        in_district_code: district,
        in_city_id: city!.id,
        in_area_id: null,
        in_example_name: typed,
    });

    expect(sorted, sorted?.message).toBeNull();

    return city!;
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

        // The towns these made. town_names goes with them, by the
        // foreign key.
        await client.from("cities").delete().ilike("name", "E2E Town %");
        await client.from("town_names").delete().in("district_code", ["X99000011", "X99000012"]);
    });

    test.afterAll(async () => {
        const client = admin();
        await client.from("postcode_lookups").delete().in("postcode", lookups.map((row) => row.postcode));

        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        await client.from("platform_admins").delete().eq("user_id", businessUserId);
    });

    test("renaming keeps the old name matching and the old address working", async () => {
        const { client } = await asAdmin();

        const before = await townSorted(client, {
            name: "E2E Town Northfield",
            typed: "Northfield",
            district: "X99000011",
        });

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield", area: "High Street" });

        const { error } = await client.rpc("rename_city", {
            for_city_id: before!.id,
            new_name: "E2E Town Northtown",
            new_slug: null,
        });

        expect(error, error?.message).toBeNull();

        const after = await cityNamed(admin(), "E2E Town Northtown");

        expect(after!.slug).toBe("e2e-town-northtown");
        // The old name still matches what a business types.
        expect(after!.aliases).toContain("E2E Town Northfield");
        // And the old address still finds it, which is what a poster has
        // printed on it.
        expect(after!.slug_history).toContain("e2e-town-northfield");

        // Renaming the town does NOT rewrite what the business typed.
        // "Northfield" is their word for where they are, and the sorted
        // name still files them into the town whatever it is called now.
        const { data: location } = await admin()
            .from("business_locations")
            .select("city")
            .eq("city_id", after!.id)
            .limit(1)
            .single();

        expect(location!.city).toBe("Northfield");

        // A business that types the same name is still filed here.
        await business(admin(), { postcode: "ZE1 0AB", town: "Northfield" });

        const { data: second } = await admin()
            .from("business_locations")
            .select("city_id, city")
            .eq("postal_code", "ZE1 0AB")
            .limit(1)
            .single();

        expect(second!.city_id).toBe(after!.id);
        expect(second!.city).toBe("Northfield");

        // It is written down.
        const { data: logged } = await admin()
            .from("audit_logs")
            .select("action, metadata")
            .eq("entity_id", after!.id)
            .eq("action", "city_renamed")
            .limit(1)
            .single();

        expect(logged!.metadata).toMatchObject({
            from: "E2E Town Northfield",
            to: "E2E Town Northtown",
        });
    });

    test("merging two cities moves everything and says how much first", async () => {
        const { client } = await asAdmin();

        const north = await townSorted(client, {
            name: "E2E Town Northfield",
            typed: "Northfield",
            district: "X99000011",
        });
        const south = await townSorted(client, {
            name: "E2E Town Southfield",
            typed: "Southfield",
            district: "X99000012",
        });

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield", area: "High Street" });
        await business(admin(), { postcode: "ZE2 9AA", town: "Southfield", area: "High Street" });

        // The preview comes before anything moves, and is what the page
        // shows (mockup 190).
        const { data: preview, error: previewed } = await client
            .rpc("merge_city_preview", { from_city_id: south!.id, into_city_id: north!.id })
            .maybeSingle<{
                businesses: number;
                areas_joining: number;
                areas_merging: number;
                names: number;
                from_slug: string;
            }>();

        expect(previewed, previewed?.message).toBeNull();
        expect(Number(preview!.businesses)).toBe(1);
        // Both have a High Street, so the two become one rather than two.
        expect(Number(preview!.areas_merging)).toBe(1);
        expect(Number(preview!.areas_joining)).toBe(0);
        // The preview says what it is really moving: the name that
        // files a business there.
        expect(Number(preview!.names)).toBe(1);
        expect(preview!.from_slug).toBe("e2e-town-southfield");

        const { error } = await client.rpc("merge_city_into", {
            from_city_id: south!.id,
            into_city_id: north!.id,
        });

        expect(error, error?.message).toBeNull();

        // Southfield has gone, its name answers to Northfield, and its
        // address redirects.
        expect(await cityNamed(admin(), "E2E Town Southfield")).toBeNull();

        const kept = await cityNamed(admin(), "E2E Town Northfield");

        expect(kept!.aliases).toContain("E2E Town Southfield");
        expect(kept!.slug_history).toContain("e2e-town-southfield");

        // Both businesses are in it, and there is one High Street.
        const { count: businesses } = await admin()
            .from("business_locations")
            .select("id", { count: "exact", head: true })
            .eq("city_id", kept!.id);

        expect(businesses).toBe(2);

        const { data: areas } = await admin().from("areas").select("name").eq("city_id", kept!.id);

        expect(areas!.filter((area) => area.name === "High Street")).toHaveLength(1);

        // Both names now file into the town that was kept, each still
        // under the council it was sorted in.
        const { data: names } = await admin()
            .from("town_names")
            .select("example_name, district_code")
            .eq("city_id", kept!.id)
            .order("example_name");

        expect(names!.map((row) => row.example_name)).toEqual(["Northfield", "Southfield"]);
        expect(new Set(names!.map((row) => row.district_code)).size).toBe(2);
    });

    test("two areas a letter apart become one, and the old spelling still finds it", async () => {
        const { client } = await asAdmin();

        const city = await townSorted(client, {
            name: "E2E Town Northfield",
            typed: "Northfield",
            district: "X99000011",
        });

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield", area: "Larkhall" });
        await business(admin(), { postcode: "ZE1 0AB", town: "Northfield", area: "Larkhal" });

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

        // Both businesses are in the one area now.
        const { data: both } = await admin()
            .from("business_locations")
            .select("region")
            .eq("area_id", right.id);

        expect(both).toHaveLength(2);

        // And both read Larkhall. The area field is a choice from a
        // town's areas rather than free text, so file_location
        // canonicalises it; the town is the other way round and stays
        // exactly as typed. "Larkhal" is kept as an alias, so the next
        // business that types it lands here too.
        expect(both!.every((row) => row.region === "Larkhall")).toBe(true);
    });

    test("hiding a city takes it off the site and leaves the businesses alone", async () => {
        const { client } = await asAdmin();

        const city = await townSorted(client, {
            name: "E2E Town Northfield",
            typed: "Northfield",
            district: "X99000011",
        });

        const id = await business(admin(), { postcode: "ZE1 0AA", town: "Northfield" });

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
        const { client: asAdminClient } = await asAdmin();

        const city = await townSorted(asAdminClient, {
            name: "E2E Town Northfield",
            typed: "Northfield",
            district: "X99000011",
        });

        await business(admin(), { postcode: "ZE1 0AA", town: "Northfield" });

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

        // Sorting a name is an admin's job too. It says no in its own
        // words, which are part of what is being checked: a function
        // that refuses silently is a function somebody trusts.
        for (const [name, args] of [
            [
                "sort_town_name",
                {
                    in_country: "GB",
                    in_name_key: "nope",
                    in_district_code: "X99000011",
                    in_city_id: city!.id,
                    in_area_id: null,
                    in_example_name: "Nope",
                },
            ],
            [
                "unsort_town_name",
                { in_country: "GB", in_name_key: "nope", in_district_code: "X99000011" },
            ],
        ] as const) {
            const { error } = await client.rpc(name, args);

            expect(error?.message, name).toContain("Only a platform admin");
        }

        // And it really is still called what it was.
        expect((await cityNamed(admin(), "E2E Town Northfield"))!.name).toBe(
            "E2E Town Northfield",
        );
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
        // The same lookups the rules above use: without them nothing
        // knows which council a postcode is in, so nothing can file.
        await seedLookups(admin());
    });

    test.afterAll(async () => {
        const client = admin();
        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        await client.from("cities").delete().ilike("name", "E2E Town %");
        await client.from("postcode_lookups").delete().in("postcode", lookups.map((row) => row.postcode));
        await client.from("platform_admins").delete().eq("user_id", businessUserId);
    });

    test("lists the cities, and the postcode check says where one goes", async ({ page }) => {
        await page.goto("/admin/cities");

        await expect(page.getByRole("heading", { name: "Towns and cities", level: 1 })).toBeVisible();
        await expect(page.getByText(/Nobody waits on you/)).toBeVisible();

        // The three numbers mockup 188 shows, and the one that links
        // to the names waiting.
        await expect(page.getByText(/towns and cities|town or city/).first()).toBeVisible();
        await expect(page.getByRole("link", { name: /names to sort/ })).toBeVisible();

        await page.locator("#check-postcode").fill("BS7 8AE");
        await page.getByRole("button", { name: "Check" }).click();

        // The lookup's own three facts, whether or not anything is
        // sorted around there yet.
        await expect(page.getByText(/council Bristol/)).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText(/travel-to-work area/)).toBeVisible();
    });

    test("a town's own page shows the names that go here, its areas and its name", async ({
        page,
    }) => {
        // A town of this test's own: the sample data sorts nothing, so
        // there is no Bristol to open until somebody does.
        const { client } = await asAdmin();
        const city = await townSorted(client, {
            name: "E2E Town Pageview",
            typed: "Pageview",
            district: "X99000011",
        });

        try {
            await page.goto(`/admin/cities/${city.slug}`);

            await expect(
                page.getByRole("heading", { name: "E2E Town Pageview", level: 1 }),
            ).toBeVisible();
            await expect(page.getByRole("heading", { name: "Names that go here" })).toBeVisible();
            await expect(page.getByRole("heading", { name: "Areas" })).toBeVisible();

            // The name that files a business here, with the council it
            // was sorted under, and the two things that can be done to
            // it.
            await expect(page.getByText("Pageview", { exact: true })).toBeVisible();
            await expect(page.getByText("Northfield")).toBeVisible();
            await expect(page.getByRole("button", { name: "Unsort" }).first()).toBeVisible();
            // "Move" is also what an area's own row offers, so this is
            // the first one: the name's.
            await expect(page.getByRole("button", { name: "Move" }).first()).toBeVisible();

            // The name is editable, and saving is off until something changes.
            await expect(page.locator("#city-name")).toHaveValue("E2E Town Pageview");
            await expect(page.getByRole("button", { name: "Save name" })).toBeDisabled();

            await page.locator("#city-name").fill("E2E Town Pageview!");
            await expect(page.getByText(/The old address will keep working/)).toBeVisible();
            await expect(page.getByRole("button", { name: "Save name" })).toBeEnabled();
        } finally {
            await admin().from("cities").delete().eq("id", city.id);
        }
    });

    test("an area has a page of its own, saying how businesses end up there", async ({ page }) => {
        const { client } = await asAdmin();
        const city = await townSorted(client, {
            name: "E2E Town Areaview",
            typed: "Areaview",
            district: "X99000011",
        });

        // Two businesses, one of them typing the area in lower case:
        // file_location canonicalises a typed area, so both end up on
        // one row reading the area's own name.
        const first = await business(admin(), {
            postcode: "ZE1 0AA",
            town: "Areaview",
            area: "Mill Quarter",
        });
        const second = await business(admin(), {
            postcode: "ZE1 0AB",
            town: "Areaview",
            area: "mill quarter",
        });

        try {
            const { data: area } = await admin()
                .from("areas")
                .select("slug, name")
                .eq("city_id", city.id)
                .single();

            await page.goto(`/admin/cities/${city.slug}/areas/${area!.slug}`);

            await expect(
                page.getByRole("heading", { name: "Mill Quarter", level: 1 }),
            ).toBeVisible();
            await expect(page.getByText(/An area of E2E Town Areaview/)).toBeVisible();

            // The panel the page exists for.
            await expect(
                page.getByRole("heading", { name: "How businesses end up here" }),
            ).toBeVisible();
            await expect(
                page.getByText("Area, with E2E Town Areaview as their town"),
            ).toBeVisible();
            // One row, both businesses: the lower-case spelling was
            // canonicalised when it filed, which is why there is no
            // second row and nothing to list as an "also".
            const row = page.locator("tr").filter({ hasText: "Mill Quarter" }).first();

            await expect(row).toContainText("2");

            // And who is in it.
            await expect(
                page.getByRole("heading", { name: /Businesses in Mill Quarter/ }),
            ).toBeVisible();
            await expect(page.getByText("ZE1 0AA", { exact: false })).toBeVisible();

            // Its own page is reached from its town's.
            await page.goto(`/admin/cities/${city.slug}`);
            await expect(page.getByRole("link", { name: "Mill Quarter" })).toBeVisible();
        } finally {
            await admin().from("businesses").delete().in("id", [first, second]);
            await admin().from("cities").delete().eq("id", city.id);
        }
    });

    test("unsorting a name from its town puts the businesses back on To sort", async ({ page }) => {
        const { client } = await asAdmin();
        const city = await townSorted(client, {
            name: "E2E Town Unsorting",
            typed: "Unsorting",
            district: "X99000011",
        });

        const id = await business(admin(), { postcode: "ZE1 0AA", town: "Unsorting" });

        try {
            // It filed itself when it saved, because the name was
            // already sorted.
            const { data: filed } = await admin()
                .from("business_locations")
                .select("city_id")
                .eq("business_id", id)
                .single();

            expect(filed!.city_id).toBe(city.id);

            await page.goto(`/admin/cities/${city.slug}`);
            await page.getByRole("button", { name: "Unsort" }).first().click();

            // The name goes, and the business it filed comes unfiled
            // with it: an unsorted name is exactly what To sort is for.
            await expect
                .poll(async () => {
                    const { data } = await admin()
                        .from("business_locations")
                        .select("city_id")
                        .eq("business_id", id)
                        .single();

                    return data!.city_id;
                }, { timeout: 20_000 })
                .toBeNull();

            const { count } = await admin()
                .from("town_names")
                .select("name_key", { count: "exact", head: true })
                .eq("city_id", city.id);

            expect(count ?? 0).toBe(0);

            // Its page still says what they typed.
            const { data: still } = await admin()
                .from("business_locations")
                .select("city")
                .eq("business_id", id)
                .single();

            expect(still!.city).toBe("Unsorting");
        } finally {
            await admin().from("businesses").delete().eq("id", id);
            await admin().from("cities").delete().eq("id", city.id);
        }
    });
});
