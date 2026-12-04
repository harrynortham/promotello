import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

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
