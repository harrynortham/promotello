import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { CUSTOMER_AUTH, STATE_PATH } from "../global-setup";
import { signInWithCode } from "../sign-in";

// The three offers pages (77, 220) and the two nothing-here states
// (157, 158).

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

// Their own customer, signed in through the real form. The suite
// shares one customer whose pre-claimed offer redeem-offer.spec.ts
// scans, and emptying that wallet to see an empty page is how this
// spec would break two others.
async function aCustomerWho(holds: "nothing" | "only used", page: Parameters<typeof signInWithCode>[0]) {
    const email = `offers-${holds.replace(/ /g, "-")}@example.test`;
    const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
    const found = list.users.find((one) => one.email === email);
    const user =
        found ??
        (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

    await admin().from("offer_redemptions").delete().eq("user_id", user.id);

    if (holds === "only used") {
        const today = new Date().toISOString().slice(0, 10);
        const { data: offers } = await admin()
            .from("offers")
            .select("id, expires_at")
            .eq("approval_status", "approved")
            .is("plan_paused_at", null)
            .limit(8);

        const live = (offers ?? []).find((offer) => !offer.expires_at || offer.expires_at >= today);
        const { data: row } = await admin()
            .from("offer_redemptions")
            .insert({ user_id: user.id, offer_id: live!.id })
            .select("id")
            .single();

        await admin()
            .from("offer_redemptions")
            .update({ used_at: new Date().toISOString() })
            .eq("id", row!.id);
    }

    await signInWithCode(page, email, "/dashboard/offers");

    return user;
}

test("the three pages each carry their own offers, and the counts say how many", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    const { customerUserId } = state();

    const { count: used } = await admin()
        .from("offer_redemptions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", customerUserId)
        .not("used_at", "is", null);

    await page.goto("/dashboard/offers");

    // The page they are on says so, for a screen reader.
    await expect(page.getByRole("link", { name: /^Ready \(\d+\)$/ })).toHaveAttribute("aria-current", "page");

    // The counts are theirs, not a guess.
    await expect(page.getByRole("link", { name: `Used (${used ?? 0})` })).toBeVisible();

    await page.getByRole("link", { name: /^Used \(/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/offers\/used$/);
    await expect(page.getByRole("link", { name: /^Used \(/ })).toHaveAttribute("aria-current", "page");

    await page.getByRole("link", { name: /^Ran out \(/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/offers\/ran-out$/);
    await expect(page.getByRole("link", { name: /^Ran out \(/ })).toHaveAttribute("aria-current", "page");
});

test("a customer who has never grabbed one sees 157", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("nothing", page);

    await expect(page.getByRole("heading", { name: "No offers yet" })).toBeVisible();
    await expect(page.getByText("Spotted a poster?")).toBeVisible();

    // No chips: there is nothing to filter.
    await expect(page.getByRole("link", { name: /^Ready \(/ })).toHaveCount(0);
});

test("a customer with only used offers sees 158, and its two ways on", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("only used", page);

    await expect(page.getByRole("heading", { name: "Nothing ready to use" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See what's new" })).toHaveAttribute("href", "/notifications");
    await expect(page.getByRole("link", { name: "Look at the ones you've used" })).toHaveAttribute(
        "href",
        "/dashboard/offers/used",
    );

    // The chips are there, because there is a history behind them.
    await expect(page.getByRole("link", { name: /^Used \(1\)$/ })).toBeVisible();
});
