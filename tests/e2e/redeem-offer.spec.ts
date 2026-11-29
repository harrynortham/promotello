import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

test.use({ storageState: BUSINESS_AUTH });

// The till page: find the code somebody is holding, check what the offer
// actually is, and mark it used once — with a question in between,
// because it can't be undone.
test("a code is found, checked, and marked used once", async ({ page }) => {
    const { businessId, preClaimedCode } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.goto(`/business/${businessId}/redemptions`);

    // Searching for a code that isn't theirs says so rather than showing
    // an empty list.
    await page.locator("#code").fill("ZZZZZZZZZZ");
    await page.getByRole("button", { name: "Find" }).click();
    await expect(page.getByText(/No voucher of yours has the code ZZZZZZZZZZ/)).toBeVisible({ timeout: 15_000 });

    await page.locator("#code").fill(preClaimedCode);
    await page.getByRole("button", { name: "Find" }).click();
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

    // It has moved out of "to use" and into "used".
    await page.goto(`/business/${businessId}/redemptions?show=used`);
    await expect(page.getByText(preClaimedCode).first()).toBeVisible({ timeout: 15_000 });
    await expect(
        page.locator("li").filter({ hasText: preClaimedCode }).getByRole("button", { name: "Mark as used" }),
    ).toHaveCount(0);
});

// From the offer to the vouchers it has produced: the count is on the
// offer, and the list behind it is this same till page, narrowed.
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
    await expect(ticket.getByText("used it at the counter")).toBeVisible();

    // And the list behind the count is this same till page, narrowed to
    // one offer. Nothing on the offers list links to it any anymore --
    // mockup 66 draws Edit, Share it, Make a poster and Pause, and the
    // vouchers are reached from At the counter -- but the narrowing
    // itself still works and is still what the page is built for.
    const { data: offer } = await admin()
        .from("offers")
        .select("id")
        .eq("business_id", businessId)
        .eq("title", "E2E Redeem Test Offer")
        .single();

    await page.goto(`/business/${businessId}/redemptions?show=all&offer=${offer!.id}`);
    await expect(page.getByText("Vouchers for")).toBeVisible();
    await expect(page.getByText("E2E Redeem Test Offer").first()).toBeVisible();
    await expect(page.getByText(preClaimedCode).first()).toBeVisible();

    // And a way back out to everything.
    await page.getByRole("button", { name: "All offers" }).click();
    await expect(page.getByText("Vouchers for")).toHaveCount(0);
});
