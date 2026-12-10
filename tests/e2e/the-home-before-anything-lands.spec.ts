import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { CUSTOMER_AUTH, STATE_PATH } from "../global-setup";

// The customer's home before they hold anything (216, 217), and the
// line it switches on.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const THE_THREE = ["Your stamp cards", "Offers you've grabbed", "New from places you follow"];

async function holdingNothing(userId: string) {
    await admin().from("stamp_cards").delete().eq("user_id", userId);
    // Both halves of the wallet. getWallet() reads offers they
    // grabbed and rewards they were given, and the page counts the
    // lot -- so emptying one of the two left this customer holding
    // "one offer to use" and reading the ordinary home.
    await admin().from("offer_redemptions").delete().eq("user_id", userId);
    await admin().from("reward_vouchers").delete().eq("user_id", userId);
    await admin().from("business_followers").delete().eq("user_id", userId);
}

test("a customer holding nothing is told how it fills up", async ({ browser }) => {
    const { customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    await holdingNothing(customerUserId);

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Get your first one" })).toBeVisible();
    // Either apostrophe: the page sets it as a typographic one, the
    // way the rest of this copy does.
    await expect(page.getByText(/You.re in\. Nothing here yet, so here.s how it fills up\./)).toBeVisible();
    await expect(page.getByRole("link", { name: "How Promotello works" })).toHaveAttribute("href", "/me");

    // The three sections are not drawn at all -- not as headings, not
    // as empty boxes, not as "See all" links.
    for (const heading of THE_THREE) {
        await expect(page.getByText(heading, { exact: true })).toHaveCount(0);
    }

    // The two examples are pictures: announced as one image each,
    // with nothing in them to press.
    await expect(page.getByRole("link", { name: /Sharp Barbers|Odd Sock/ })).toHaveCount(0);
});

test("one place followed is the normal home", async ({ browser }) => {
    const { customerUserId, businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    await holdingNothing(customerUserId);
    await admin().from("business_followers").insert({ user_id: customerUserId, business_id: businessId });

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await page.goto("/dashboard");

        await expect(page.getByText("New from places you follow")).toBeVisible();
        await expect(page.getByRole("heading", { name: "Get your first one" })).toHaveCount(0);
    } finally {
        await admin().from("business_followers").delete().eq("user_id", customerUserId);
    }
});
