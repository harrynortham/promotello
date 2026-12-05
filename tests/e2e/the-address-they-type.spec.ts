import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { placeKey } from "../../lib/places/similar";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

// The address form, from the business's side of it (mockups 174 and 182).
//
// It replaces the-postcode-fills-it-in.spec.ts, which tested the thing
// docs/UK-WIDE-SORTING.md removed. The form fills nothing in now: the
// business types its town and its area, and their page shows those
// words from the moment it saves. Where it is filed is decided later,
// when somebody sorts the name on To sort.
//
// What is worth checking here is not the filing -- that is
// filing-a-location.spec.ts, at the database, where the filing lives --
// but the promises the form makes:
//
//   it asks, and never answers for them
//   it saves whatever they type, including a name nobody has sorted
//   it says something when the town looks wrong, and still saves
//   a postcode service that is down changes nothing they see
//   an edit whose new postcode cannot be looked up keeps its place

test.use({ storageState: BUSINESS_AUTH });

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

function businessId() {
    return JSON.parse(fs.readFileSync(STATE_PATH, "utf8")).businessId as string;
}

async function location(id: string) {
    const { data } = await admin()
        .from("business_locations")
        .select("city, region, postal_code, street_private, city_id")
        .eq("business_id", id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

    return data;
}

test("the form asks for the town and never answers for them", async ({ page }) => {
    await page.goto(`/business/${businessId()}/address`);

    const postcode = page.locator("#postalCode");
    const town = page.locator("#city");
    const area = page.locator("#region");

    await town.fill("");
    await area.fill("");
    await postcode.fill("BS7 8AE");
    await postcode.blur();

    // A second or two is long enough for a lookup to have filled these
    // in, which is exactly what must not happen any more.
    await page.waitForTimeout(2_000);

    await expect(town).toHaveValue("");
    await expect(area).toHaveValue("");

    // And the line that used to explain the filling is gone with it.
    await expect(page.getByText(/Filled in from your postcode/i)).toHaveCount(0);

    // What the fields say instead.
    await expect(page.getByText(/town or city people would say/i)).toBeVisible();
    await expect(page.getByText(/neighbourhood, if people use one/i)).toBeVisible();
});

test("a town nobody has sorted saves, and the page keeps their words", async ({ page }) => {
    await page.goto(`/business/${businessId()}/address`);

    await page.locator("#postalCode").fill("BS7 8AE");
    await page.getByLabel("Address line 1").fill("12 Gloucester Road");
    await page.locator("#city").fill("Bishopston");
    await page.locator("#region").fill("");

    await page.getByRole("button", { name: /Save/i }).first().click();

    await expect
        .poll(async () => (await location(businessId()))?.city, { timeout: 20_000 })
        .toBe("Bishopston");

    const saved = await location(businessId());

    // Their words, exactly. Unsorted is not an error and holds nothing
    // up: the address is saved and the page works.
    expect(saved!.city).toBe("Bishopston");
    expect(saved!.postal_code).toBe("BS7 8AE");
});

// docs/UK-WIDE-SORTING.md, "A gentle check on the town field". A
// warning, not an error: both of these save.
test("a postcode in the town field is pointed out, and still saves", async ({ page }) => {
    await page.goto(`/business/${businessId()}/address`);

    const town = page.locator("#city");

    await town.fill("BS7 8NZ");
    await town.blur();

    const note = page.locator("#city-note");

    await expect(note).toContainText("That looks like a postcode. Which town or city is it in?");
    // A warning, so it is told rather than announced as a failure.
    await expect(note).toHaveAttribute("role", "status");

    // Nothing is blocked.
    await expect(page.getByRole("button", { name: /Save/i }).first()).toBeEnabled();

    // And it goes when they answer it.
    await town.fill("Bristol");
    await town.blur();
    await expect(note).toHaveCount(0);
});

test("their own business name in the town field is pointed out too", async ({ page }) => {
    const { data: business } = await admin()
        .from("businesses")
        .select("name")
        .eq("id", businessId())
        .single();

    await page.goto(`/business/${businessId()}/address`);

    const town = page.locator("#city");

    await town.fill(business!.name);
    await town.blur();

    await expect(page.locator("#city-note")).toContainText(
        "That's your business name. Which town or city are you in?",
    );
});

test("a postcode the service cannot answer changes nothing they see", async ({ page }) => {
    await page.route("**/api/**postcode**", (route) => route.abort("failed"));
    await page.goto(`/business/${businessId()}/address`);

    const town = page.locator("#city");

    await town.fill("Bristol");
    await town.blur();

    // No note, no error, no spinner waiting on a service: the form does
    // not ask it anything any more.
    await expect(page.locator("#city-note")).toHaveCount(0);
    await expect(page.getByText(/couldn't check that postcode/i)).toHaveCount(0);
});

// Keeping its place through an edit (docs/UK-WIDE-SORTING.md, added
// after step 6).
//
// Both of these need the business to be filed somewhere, and the test
// business types a town nobody has sorted -- so this sorts it, the way
// somebody would on To sort. sort_town_name() is not used: it asks who
// is sorting and the service role has no auth.uid(), so the row and
// the re-filing are its two halves, as filing-a-location.spec.ts does.
test.describe("an edit that keeps its place", () => {
    const stamp = Date.now();
    let townId: string | undefined;
    let nameKey: string | undefined;
    let district: string | undefined;

    test.beforeAll(async () => {
        const client = admin();
        const here = await location(businessId());

        const { data: look } = await client
            .from("postcode_lookups")
            .select("district_code")
            .eq("postcode", here!.postal_code!)
            .maybeSingle();

        district = look?.district_code ?? undefined;

        if (!district) return;

        nameKey = placeKey(here!.city!) || undefined;

        // If that name is already sorted -- the seed sorts "Bristol",
        // and the test business types it -- then the business is
        // already filed and there is nothing to arrange. Touching it
        // would delete the seed's own row in afterAll and leave every
        // spec that runs later looking at an unsorted Bristol.
        const { data: already } = await client
            .from("town_names")
            .select("city_id")
            .eq("country", "GB")
            .eq("name_key", nameKey!)
            .eq("district_code", district)
            .maybeSingle();

        if (already) {
            nameKey = undefined;
            district = undefined;
            return;
        }

        const { data: town } = await client
            .from("cities")
            .insert({ name: `E2E Filed Town ${stamp}`, slug: `e2e-filed-town-${stamp}` })
            .select("id")
            .single();

        townId = town!.id;

        await client.from("town_names").upsert(
            {
                country: "GB",
                name_key: nameKey,
                district_code: district,
                city_id: townId,
                example_name: here!.city!,
            },
            { onConflict: "country,name_key,district_code" },
        );

        await client.rpc("refile_for_town_name", {
            in_country: "GB",
            in_name_key: nameKey,
            in_district_code: district,
        });
    });

    test.afterAll(async () => {
        const client = admin();

        if (nameKey && district) {
            await client
                .from("town_names")
                .delete()
                .eq("name_key", nameKey)
                .eq("district_code", district);

            await client.rpc("refile_for_town_name", {
                in_country: "GB",
                in_name_key: nameKey,
                in_district_code: district,
            });
        }

        if (townId) await client.from("cities").delete().eq("id", townId);
    });

    // A postcode nobody can look up does not take a business off its
    // listing.
    //
    // A new postcode and an unreachable service are the same case at
    // the database: neither leaves a lookup row, so file_location has
    // no council to look the name up in. It used to unfile the business
    // for that, which meant correcting a postcode while postcodes.io
    // was down dropped a live shop out of its town's listing until the
    // nightly catch-up put it back. Now the filing it had is kept.
    test("a postcode that cannot be looked up keeps the business where it was", async ({ page }) => {
        const id = businessId();
        const before = await location(id);

        expect(before?.city_id, "the business starts out filed").not.toBeNull();

        await page.goto(`/business/${id}/address`);

        const postcode = page.locator("#postalCode");

        // The form fills itself in from the server after it mounts, so
        // anything typed before that arrives is appended to rather than
        // replaced. Waiting for it to be populated is what makes this
        // deterministic rather than usually right.
        await expect(postcode).not.toHaveValue("");

        // Well-formed and not a real postcode, so the service answers
        // "no such postcode" and nothing is cached -- the same state as
        // the service being unreachable.
        await postcode.clear();
        await expect(postcode).toHaveValue("");
        await postcode.fill("ZZ99 9ZZ");
        await expect(postcode).toHaveValue("ZZ99 9ZZ");

        await page.getByRole("button", { name: /Save/i }).first().click();

        await expect
            .poll(async () => (await location(id))?.postal_code, { timeout: 20_000 })
            .toBe("ZZ99 9ZZ");

        const after = await location(id);

        // Still in its town, and still saying what it typed.
        expect(after?.city_id, "it keeps the town it was filed in").toBe(before?.city_id);
        expect(after?.city).toBe(before?.city);

        // Put it back, and the real postcode files it the same way again.
        await postcode.clear();
        await expect(postcode).toHaveValue("");
        await postcode.fill(before!.postal_code!);
        await page.getByRole("button", { name: /Save/i }).first().click();

        await expect
            .poll(async () => (await location(id))?.postal_code, { timeout: 20_000 })
            .toBe(before!.postal_code);

        expect((await location(id))?.city_id).toBe(before?.city_id);
    });

    // The other half of the same rule: a street edit is not a move, so
    // it never looks a postcode up and never re-files.
    test("changing only the street does not re-file the business", async ({ page }) => {
        const id = businessId();
        const before = await location(id);

        await page.goto(`/business/${id}/address`);

        const street = page.locator("#addressLine1");

        await expect(street).not.toHaveValue("");

        const was = await street.inputValue();

        await street.clear();
        await expect(street).toHaveValue("");
        await street.fill("99 Nothing To Do With Filing Street");
        await expect(street).toHaveValue("99 Nothing To Do With Filing Street");

        await page.getByRole("button", { name: /Save/i }).first().click();

        await expect
            .poll(async () => {
                const { data } = await admin()
                    .from("business_locations")
                    .select("address_line_1")
                    .eq("business_id", id)
                    .order("created_at", { ascending: true })
                    .limit(1)
                    .maybeSingle();

                return data?.address_line_1;
            }, { timeout: 20_000 })
            .toBe("99 Nothing To Do With Filing Street");

        const after = await location(id);

        expect(after?.city_id).toBe(before?.city_id);
        expect(after?.city).toBe(before?.city);

        await street.clear();
        await expect(street).toHaveValue("");
        await street.fill(was);
        await page.getByRole("button", { name: /Save/i }).first().click();
    });
});
