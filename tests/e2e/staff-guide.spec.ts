import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { BUSINESS_AUTH, CUSTOMER_AUTH, STATE_PATH } from "../global-setup";
import { closeOpenCards } from "../stamp-card-helpers";

// The page for the wall behind the till: what to do when somebody holds
// out a phone, and what the messages mean. It is printed by whoever
// works there, so a member is enough — and nobody else sees it.

function state() {
    return JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
}

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

test("the staff sheet says what to do, in the business's own terms", async ({ browser }) => {
    test.setTimeout(180_000);
    const { businessId } = state();
    const client = admin();

    const { data: open } = await client
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await client.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(client, businessId);
    const { data: program } = await client
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Till guide ${Date.now()}`,
            stamps_required: 9,
            reward: "A free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const staff = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        // The way in is from where staff already are, whether or not a
        // card is on offer: it sits in the header, not inside a card.
        await staff.goto(`/business/${businessId}/stamp-card`);
        // It is a link in the "For whoever's serving" panel now
        // (mockup 151), not a button in the page header.
        await staff.getByRole("link", { name: "Print the staff guide" }).click();
        await staff.waitForURL(new RegExp(`/staff-guide/${businessId}$`), { timeout: 60_000 });

        // Both halves of the counter.
        await expect(staff.getByRole("heading", { name: "A voucher" })).toBeVisible({ timeout: 30_000 });
        await expect(staff.getByRole("heading", { name: "A stamp card" })).toBeVisible();

        // Their card, so whoever reads it knows what they are promising.
        await expect(staff.getByText("Ours is 9 stamps for a free coffee.")).toBeVisible();

        // The messages they will actually see, in both flows.
        await expect(staff.getByText("Already used")).toBeVisible();
        await expect(staff.getByText("Stamped in the last 10 minutes")).toBeVisible();
        await expect(staff.getByText("This card is finished")).toBeVisible();

        // It is a sheet of paper: the controls are not on it.
        await expect(staff.getByRole("button", { name: /Print or save as PDF/ })).toBeVisible();
        await staff.emulateMedia({ media: "print" });
        await expect(staff.getByRole("button", { name: /Print or save as PDF/ })).toBeHidden();
        await expect(staff.getByRole("heading", { name: "A stamp card" })).toBeVisible();
    } finally {
        await client.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

test("a customer who doesn't work there cannot open it", async ({ browser }) => {
    test.setTimeout(120_000);
    const { businessId } = state();
    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    await customer.goto(`/staff-guide/${businessId}`);

    await expect(customer.getByRole("heading", { name: "A stamp card" })).toHaveCount(0);
    await expect(customer.getByText(/404|not be found|Page not found/i).first()).toBeVisible({
        timeout: 30_000,
    });
});

// The help centre is where somebody looks when they are not at the
// till, so it has to say the same things.
test("the help centre says how a card is stamped, and where the staff guide is", async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto("/help");

    // Each guide is a details/summary that opens on press.
    // "Staff", not "till": the words settled on staff scanning on a
    // phone rather than anything behind a counter (docs/VOICE.md).
    const guide = page.locator("summary").filter({ hasText: "Print the guide for your staff" });
    await expect(guide).toBeVisible({ timeout: 60_000 });
    await guide.click();
    await expect(page.getByText("Choose Print the staff guide.")).toBeVisible();

    const stamping = page.locator("summary").filter({ hasText: "Stamp a customer\u2019s card" });
    await stamping.click();
    await expect(page.getByText(/Tap Add a stamp\. One stamp per visit/)).toBeVisible();

    const deal = page.locator("summary").filter({ hasText: "Change the deal without breaking a promise" });
    await expect(deal).toBeVisible();
    await deal.click();
    await expect(page.getByText(/it does not start again/)).toBeVisible();
});
