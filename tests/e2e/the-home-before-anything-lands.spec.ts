import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH } from "../global-setup";
import { signInWithCode } from "../sign-in";

// The customer's home before they hold anything (216, 217), and the
// line it switches on.
//
// Its own customer, signed in through the real form. This spec is
// about a person holding nothing, and the suite's shared customer is
// holding what four other specs read -- emptying that wallet is how
// this one used to leave the offers, places and stamp card specs
// looking at a page that says "no offers yet".

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

// The three 227 draws. They were "Your stamp cards", "Offers you've
// grabbed" and "New from places you follow" on the home 75 and 81
// drew.
const THE_THREE = ["Ready to use", "Stamp cards on the go", "From places you follow"];

// Nobody else's rows: this customer is made here and holds nothing
// to begin with. The deletes are what makes a re-run clean.
async function aCustomerHoldingNothing(page: Parameters<typeof signInWithCode>[0]) {
    const email = "home-holding-nothing@example.test";
    const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
    const found = list.users.find((one) => one.email === email);
    const user =
        found ?? (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

    await holdingNothing(user.id);
    await signInWithCode(page, email, "/dashboard");

    // Settled before the test does anything: signing in is still
    // navigating for a moment after it returns, and a reload on top
    // of that aborts.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");

    return user;
}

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
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerHoldingNothing(page);

    await expect(page.getByRole("heading", { name: "Get your first one" })).toBeVisible();
    // Either apostrophe: the page sets it as a typographic one, the
    // way the rest of this copy does.
    await expect(page.getByText(/You.re in\. Nothing here yet, so here.s how it fills up\./)).toBeVisible();
    // The page that answers it, not /me's overview.
    await expect(page.getByRole("link", { name: "How Promotello works" })).toHaveAttribute(
        "href",
        "/me/how-it-works",
    );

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
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const user = await aCustomerHoldingNothing(page);
    const customerUserId = user.id;

    await admin().from("business_followers").insert({ user_id: customerUserId, business_id: businessId });

    try {
        await page.goto("/dashboard");

        await expect(page.getByText("From places you follow")).toBeVisible();
        await expect(page.getByRole("heading", { name: "Get your first one" })).toHaveCount(0);
    } finally {
        await admin().from("business_followers").delete().eq("user_id", customerUserId);
    }
});
