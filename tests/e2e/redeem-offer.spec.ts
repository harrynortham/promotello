import { test, expect } from "@playwright/test";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

test.use({ storageState: BUSINESS_AUTH });

// Scanning: find the code somebody is holding, check what the offer
// actually is, and mark it used once — with a question in between,
// because it can't be undone.
test("a code is found, checked, and marked used once", async ({ page }) => {
    const { businessId, preClaimedCode } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    // Looking a code up is on Home, beside the scanner.
    await page.goto(`/business/${businessId}?scan=1`);

    // A code that isn't theirs says so rather than showing an empty list.
    await page.locator("#look-up-code").fill("ZZZZZZZZZZ");
    await page.getByRole("button", { name: "Find it" }).click();
    await expect(page.getByText(/Can't find ZZZZZZZZZZ/).first()).toBeVisible({ timeout: 15_000 });

    // The answer comes back in a dialog over the box, so it has to be
    // shut before the next code can be typed.
    await page.keyboard.press("Escape");
    await expect(page.getByText(/Can't find ZZZZZZZZZZ/)).toHaveCount(0);

    await page.locator("#look-up-code").fill(preClaimedCode);
    await page.getByRole("button", { name: "Find it" }).click();
    await expect(page.getByText(preClaimedCode).first()).toBeVisible({ timeout: 15_000 });

    // Who is standing there, which the list never said before. The e2e
    // customer has a name on their account; a customer who gave us none
    // simply doesn't get a name here.
    const row = page.locator("li").filter({ hasText: preClaimedCode });
    await expect(row, "apply supabase/migrations/20261214090000_who_claimed_it.sql first").toContainText(
        "Ellie",
    );

    // What the offer covers, for the owner who has forgotten it.
    await page.getByRole("button", { name: "Offer details" }).first().click();
    await expect(page.getByText("A test offer for the redeem flow.")).toBeVisible();
    await expect(page.getByText("For automated tests only.")).toBeVisible();

    // Marking it used asks first, and names what is being given away.
    await page.getByRole("button", { name: "Mark as used" }).first().click();

    const confirm = page.getByRole("dialog");
    await expect(confirm.getByText("Mark this voucher as used?")).toBeVisible();
    await expect(confirm.getByText(preClaimedCode)).toBeVisible();
    await expect(confirm.getByText(/can.t be undone/)).toBeVisible();

    await confirm.getByRole("button", { name: "Yes, mark it used" }).click();

    // And says so when it comes back.
    await expect(page.getByText(`Voucher ${preClaimedCode} is used`)).toBeVisible({ timeout: 20_000 });

    // And it lands in the record, under today, as an offer.
    await page.goto(`/business/${businessId}/used-and-stamped?what=offers`);
    await expect(page.getByText("E2E Redeem Test Offer").first()).toBeVisible({ timeout: 15_000 });

    // The record says what happened, not the code: a code is for
    // finding a voucher, and that is on Home.
    await expect(page.getByText(preClaimedCode)).toHaveCount(0);
});

// From the offer to what it has produced: the count is on the offer
// ticket, and the record behind it is Used and stamped.
test("an offer counts its vouchers and leads to them", async ({ page }) => {
    const { businessId, preClaimedCode } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.goto(`/business/${businessId}/offers`);

    // The live offer counts in words rather than in a ratio: how many
    // grabbed it, and how many of those turned up
    // (docs/restyle/mockups/66).
    const ticket = page
        .getByRole("article")
        .filter({ hasText: "E2E Redeem Test Offer" })
        .first();
    await expect(ticket.getByText("grabbed it")).toBeVisible({ timeout: 25_000 });
    await expect(ticket.getByText("used it")).toBeVisible();

    // And the voucher shows up in the record. Narrowing to one offer
    // used to live here; mockup 67 has When and What instead, and the
    // per-offer counts are the ticket on the Offers page above.
    await page.goto(`/business/${businessId}/used-and-stamped?when=month`);
    await expect(page.getByRole("heading", { name: "Used and stamped" })).toBeVisible();
    await expect(page.getByText("E2E Redeem Test Offer").first()).toBeVisible();

    // Narrowed to offers, it is still there; narrowed to stamps it is not.
    await page.goto(`/business/${businessId}/used-and-stamped?when=month&what=offers`);
    await expect(page.getByText("E2E Redeem Test Offer").first()).toBeVisible();

    await page.goto(`/business/${businessId}/used-and-stamped?when=month&what=rewards`);
    await expect(page.getByText("E2E Redeem Test Offer")).toHaveCount(0);

    // The record says who and what, not the code. A code is for
    // finding a voucher, and finding one is on Home now.
    await page.goto(`/business/${businessId}/used-and-stamped?when=month`);
    await expect(page.getByText(preClaimedCode)).toHaveCount(0);
});
