import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

// The address form, from the business's side of it (mockups 174 and 182).
//
// Postcode first, because it is the field that can fill the other two in.
// What is worth checking here is not the filing -- that is
// filing-a-location.spec.ts, at the database, where the filing lives --
// but the four promises the form makes:
//
//   it fills the town and the area in from the postcode
//   it never overwrites something they typed themselves
//   the area is optional, and so is showing the street
//   nothing it cannot answer stops them carrying on
//
// The last one is the important one. A postcode too new for the service,
// and the service being down, look the same to the business and neither is
// an error: they fill the two fields in and the address saves.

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
        .select("city, region, postal_code, street_private, town_as_given, city_id")
        .eq("business_id", id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

    return data;
}

test("the postcode fills the town and the area in", async ({ page }) => {
    await page.goto(`/business/${businessId()}/address`);

    const postcode = page.locator("#postalCode");
    const town = page.locator("#city");
    const area = page.locator("#region");

    await town.fill("");
    await area.fill("");
    await postcode.fill("BS7 8AE");
    await postcode.blur();

    await expect(town).toHaveValue("Bristol");
    // The area the businesses a few streets away use. The sample data has
    // two on Gloucester Road in BS7 8.
    await expect(area).toHaveValue("Gloucester Road");

    // And it says so, because a field that filled itself in is worth
    // pointing at.
    await expect(page.getByText(/Filled in from your postcode/)).toBeVisible();
});

test("what they typed themselves is never overwritten", async ({ page }) => {
    await page.goto(`/business/${businessId()}/address`);

    const town = page.locator("#city");

    // A Kingswood café that calls itself Bristol, typed before the
    // postcode: their words stay.
    await town.fill("Kingswood");
    await page.locator("#region").fill("");
    await page.locator("#postalCode").fill("BS7 8AE");
    await page.locator("#postalCode").blur();

    // The area was empty, so it filled; the town was not, so it did not.
    await expect(page.locator("#region")).toHaveValue("Gloucester Road");
    await expect(town).toHaveValue("Kingswood");
});

test("a postcode that isn't one is an error under the field", async ({ page }) => {
    await page.goto(`/business/${businessId()}/address`);

    await page.locator("#postalCode").fill("BS7");
    await page.getByRole("button", { name: /Save|Continue/ }).first().click();

    await expect(page.getByText("Enter a full postcode, like BS7 8AA.")).toBeVisible();
});

test("a postcode nobody recognises yet is not an error, and the address still saves", async ({ page }) => {
    const id = businessId();
    const before = await location(id);

    await page.goto(`/business/${id}/address`);

    await page.locator("#city").fill("");
    await page.locator("#region").fill("");

    // A real postcode shape the service does not have. The same thing
    // happens, and the same thing is said, when postcodes.io is down.
    await page.locator("#postalCode").fill("EX1 1AA");
    await page.locator("#postalCode").blur();

    await expect(page.getByText(/fill in your town and area below/)).toBeVisible();
    // Not an error: nothing is wrong and nobody is stopped.
    await expect(page.getByText("Enter a full postcode, like BS7 8AA.")).toHaveCount(0);

    await page.locator("#city").fill("Exeter");
    await page.locator("#region").fill("St Davids");
    await page.locator("#addressLine1").fill("1 Test Street");

    try {
        await page.getByRole("button", { name: /Save|Continue/ }).first().click();
        await page.waitForURL(`**/business/${id}`);

        const saved = await location(id);

        expect(saved!.postal_code).toBe("EX1 1AA");
        // Their own words, and no city: the daily cron files it.
        expect(saved!.city).toBe("Exeter");
        expect(saved!.region).toBe("St Davids");
        expect(saved!.city_id).toBeNull();
    } finally {
        if (before) {
            await admin()
                .from("business_locations")
                .update({
                    city: before.city,
                    region: before.region,
                    postal_code: before.postal_code,
                    street_private: before.street_private,
                })
                .eq("business_id", id);
        }
    }
});

test("the area is optional, and the street can be kept private", async ({ page }) => {
    const id = businessId();
    const before = await location(id);

    await page.goto(`/business/${id}/address`);

    // Cleared first, because a town the business already has is never
    // overwritten -- which is the test above.
    await page.locator("#city").fill("");
    await page.locator("#postalCode").fill("BS7 8AE");
    await page.locator("#postalCode").blur();
    await expect(page.locator("#city")).toHaveValue("Bristol");

    // Emptied after the fill, which is a business saying "no, I have no
    // neighbourhood" rather than a field nobody reached.
    await page.locator("#region").fill("");
    await page.locator("#addressLine1").fill("1 Test Street");

    const private_ = page.getByRole("checkbox", { name: /Keep my street address private/ });

    await expect(private_).not.toBeChecked();
    await private_.check();

    try {
        await page.getByRole("button", { name: /Save|Continue/ }).first().click();
        await page.waitForURL(`**/business/${id}`);

        const saved = await location(id);

        expect(saved!.region).toBeNull();
        expect(saved!.street_private).toBe(true);
    } finally {
        if (before) {
            await admin()
                .from("business_locations")
                .update({
                    city: before.city,
                    region: before.region,
                    postal_code: before.postal_code,
                    street_private: before.street_private,
                })
                .eq("business_id", id);
        }
    }
});
