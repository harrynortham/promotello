import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";

import { placeKey } from "../../lib/places/similar";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

// To sort, from the admin's side of it (mockup 194 and
// docs/UK-WIDE-SORTING.md addition 3).
//
// This is the first place sort_town_name() runs as a signed-in admin.
// filing-a-location.spec.ts deliberately steps around it -- the
// service role has no auth.uid(), so the function refuses it, which is
// the gate working -- and writes the row directly instead. Here the
// real function runs behind the real buttons.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const BRISTOL = "E06000023";
const SOUTH_GLOS = "E06000025";

const run = Date.now();
const names = {
    fishponds: `E2E Fishponds ${run}`,
    thornbury: `E2E Thornbury ${run}`,
};

const made: string[] = [];

async function seed(client: SupabaseClient) {
    await client.from("postcode_lookups").upsert(
        [
            {
                country: "GB",
                postcode: "BS16 3QT",
                outcode: "BS16",
                sector: "BS16 3",
                district_code: BRISTOL,
                district_name: "Bristol",
                built_up_area: "Kingswood and Fishponds",
                travel_to_work_area: "Bristol",
                latitude: 51.48,
                longitude: -2.51,
            },
            {
                country: "GB",
                postcode: "BS35 2AB",
                outcode: "BS35",
                sector: "BS35 2",
                district_code: SOUTH_GLOS,
                district_name: "South Gloucestershire",
                built_up_area: "Thornbury",
                travel_to_work_area: "Bristol",
                latitude: 51.61,
                longitude: -2.52,
            },
        ],
        { onConflict: "country,postcode" },
    );

    for (const [town, postcode] of [
        [names.fishponds, "BS16 3QT"],
        [names.thornbury, "BS35 2AB"],
    ] as const) {
        const stamp = `${town.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

        const { data: business } = await client
            .from("businesses")
            .insert({
                name: `${town} Coffee`,
                slug: stamp,
                category: "Cafés & coffee",
                approval_status: "pending",
            })
            .select("id")
            .single();

        made.push(business!.id);

        await client.from("business_locations").insert({
            business_id: business!.id,
            name: "Main location",
            address_line_1: "1 Test Street",
            city: town,
            postal_code: postcode,
        });
    }
}

// Only the names this spec sorted. Deleting everything in the council
// would take the seed's own "Bristol" with it, and the specs that run
// after this one expect a business typing Bristol to file.
const myKeys = () => [placeKey(names.fishponds), placeKey(names.thornbury)];

async function cleanUp(client: SupabaseClient) {
    for (const id of made) await client.from("businesses").delete().eq("id", id);

    await client
        .from("town_names")
        .delete()
        .in("district_code", [BRISTOL, SOUTH_GLOS])
        .in("name_key", myKeys());

    await client.from("cities").delete().ilike("name", `%${run}%`);
}

async function card(page: Page, name: string) {
    return page.locator("article").filter({ hasText: name });
}

test.describe("sorting a name", () => {
    test.beforeAll(async () => {
        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        await admin().from("platform_admins").insert({ user_id: businessUserId });
        await seed(admin());
    });

    test.afterAll(async () => {
        const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        await cleanUp(admin());
        await admin().from("platform_admins").delete().eq("user_id", businessUserId);
    });

    test("an unsorted name is on the list, with a suggestion and a reason", async ({ browser }) => {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto("/admin/cities/to-sort");

        const fishponds = await card(page, names.fishponds);

        await expect(fishponds).toBeVisible({ timeout: 20_000 });
        // The council is shown; it is never shown to a business.
        await expect(fishponds).toContainText("council Bristol");
        await expect(fishponds).toContainText("1 business");
        await expect(fishponds).toContainText("BS16 3QT");
        // A suggestion is a button, not a filing.
        await expect(fishponds).toContainText("Suggested:");

        await page.close();
    });

    // Only the appearing half: the seeded database always has
    // something unsorted in it, so "and goes when there isn't" cannot
    // honestly be asserted here. The hiding at zero is a unit test's
    // job, on the page's own condition.
    test("the Today line shows the count while there is something to sort", async ({
        browser,
    }) => {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto("/admin");
        await expect(page.getByRole("link", { name: "Sort them" })).toBeVisible({ timeout: 20_000 });
        await expect(page.getByText(/names? to sort/).first()).toBeVisible();

        await page.close();
    });

    test("two names can be put in one town at once, and each is audited on its own", async ({
        browser,
    }) => {
        const client = admin();
        const { data: city } = await client
            .from("cities")
            .insert({ name: `E2E Target ${run}`, slug: `e2e-target-${run}` })
            .select("id, name")
            .single();

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto("/admin/cities/to-sort");

        await page.getByRole("checkbox", { name: `Choose ${names.fishponds}` }).check();
        await page.getByRole("checkbox", { name: `Choose ${names.thornbury}` }).check();

        // The bar only exists once something is ticked.
        await expect(page.getByText("Put 2 in…")).toBeVisible();

        await page.getByLabel("Town or city").first().selectOption(city!.id);
        await page.getByRole("button", { name: "Put them in" }).click();

        await expect
            .poll(
                async () => {
                    const { count } = await client
                        .from("town_names")
                        .select("name_key", { count: "exact", head: true })
                        .eq("city_id", city!.id);

                    return count ?? 0;
                },
                { timeout: 30_000 },
            )
            .toBe(2);

        // One audit line per name, not one for the pair: "who put
        // Fishponds there" is the question somebody asks later.
        //
        // entity_id is the city both names went into, so it is the
        // same on both rows; the name is a key rather than a row, and
        // it is the metadata that tells the two entries apart.
        const { data: logged } = await client
            .from("audit_logs")
            .select("entity_id, metadata")
            .eq("action", "town_name_sorted")
            .eq("entity_id", city!.id)
            .order("created_at", { ascending: false });

        expect((logged ?? []).length).toBe(2);
        expect(
            new Set((logged ?? []).map((row) => (row.metadata as { name_key?: string }).name_key)).size,
            "one entry per name",
        ).toBe(2);

        await page.close();
    });

    test("cancelling accept all moves nothing", async ({ browser }) => {
        const client = admin();

        // Put both names back on the list. Deleting the town_names
        // row is not enough: the businesses it already filed keep
        // their city_id until something refiles them, which is what
        // unsort_town_name does after the delete. The service role
        // cannot call that -- it has no auth.uid() for the admin check
        // -- so this does the two halves itself.
        await client
            .from("town_names")
            .delete()
            .in("district_code", [BRISTOL, SOUTH_GLOS])
            .in("name_key", myKeys());

        for (const [town, district] of [
            [names.fishponds, BRISTOL],
            [names.thornbury, SOUTH_GLOS],
        ] as const) {
            await client.rpc("refile_for_town_name", {
                in_country: "GB",
                in_name_key: placeKey(town),
                in_district_code: district,
            });
        }

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto("/admin/cities/to-sort");

        await page.getByRole("button", { name: "Accept all suggestions" }).click();

        // The preview says what it would do, by name.
        await expect(page.getByText(names.fishponds).last()).toBeVisible();
        await expect(page.getByRole("button", { name: "Accept all", exact: true })).toBeVisible();

        await page.getByRole("button", { name: "Cancel" }).click();

        const { count } = await client
            .from("town_names")
            .select("name_key", { count: "exact", head: true })
            .in("district_code", [BRISTOL, SOUTH_GLOS])
            .in("name_key", myKeys());

        expect(count ?? 0, "cancelling moves nothing").toBe(0);

        await page.close();
    });

    // A business moving itself (docs/UK-WIDE-SORTING.md, added after
    // step 6).
    //
    // Sorting a name is already written down. This is the other half:
    // the business retypes its town, the filing follows, and the town
    // it left is where somebody would look for the reason.
    test("a business that retypes its town is written down, and says where it came from", async ({
        browser,
    }) => {
        const client = admin();

        // Sort the name first, so there is somewhere to move out of.
        const { data: town } = await client
            .from("cities")
            .insert({ name: `E2E Left Behind ${run}`, slug: `e2e-left-behind-${run}` })
            .select("id, name, slug")
            .single();

        await client.from("town_names").upsert(
            {
                country: "GB",
                name_key: placeKey(names.fishponds),
                district_code: BRISTOL,
                city_id: town!.id,
                example_name: names.fishponds,
            },
            { onConflict: "country,name_key,district_code" },
        );

        await client.rpc("refile_for_town_name", {
            in_country: "GB",
            in_name_key: placeKey(names.fishponds),
            in_district_code: BRISTOL,
        });

        const { data: filed } = await client
            .from("business_locations")
            .select("id, business_id, city")
            .eq("city_id", town!.id)
            .limit(1)
            .single();

        expect(filed, "the business is filed before it moves").not.toBeNull();

        // Its own edit, retyping the town to one nobody has sorted.
        // The service role stands in for the business here: what is
        // being tested is the trigger, and the trigger does not care
        // who saved -- only that it was not a re-file.
        await client
            .from("business_locations")
            .update({ city: `Somewhere Unsorted ${run}` })
            .eq("id", filed!.id);

        // Written down, with both sides of the move.
        const { data: logged } = await client
            .from("audit_logs")
            .select("metadata")
            .eq("action", "business_moved")
            .eq("business_id", filed!.business_id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        expect(logged, "the move is in the audit log").not.toBeNull();
        expect((logged!.metadata as { from_city?: string }).from_city).toBe(town!.name);
        expect((logged!.metadata as { to_city?: string | null }).to_city).toBeNull();

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        // The town it left says so, under "Recent changes".
        await page.goto(`/admin/cities/${town!.slug}`);

        await expect(page.getByRole("heading", { name: "Recent changes" })).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByText(/left E2E Left Behind/)).toBeVisible();

        // And its card on To sort says where it came from.
        await page.goto("/admin/cities/to-sort");

        const card = page.locator("article").filter({ hasText: `Somewhere Unsorted ${run}` });

        await expect(card).toBeVisible({ timeout: 20_000 });
        await expect(card).toContainText(`moved from ${town!.name}`);

        await page.close();

        await client
            .from("audit_logs")
            .delete()
            .eq("action", "business_moved")
            .eq("business_id", filed!.business_id);
        await client.from("cities").delete().eq("id", town!.id);
    });
});
