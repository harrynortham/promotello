import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { signInWithCode } from "../sign-in";

// The customer's home (227 phone, 228 desktop): three sections, each
// at most three things, each absent when there is nothing in it.
//
// Its own customers, signed in through the real form. The suite's
// shared customer is holding what four other specs read.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

type Holding = "everything" | "only cards on the go" | "nothing at all";

async function aCustomerHolding(holds: Holding, page: Parameters<typeof signInWithCode>[0]) {
    const email = `home-${holds.replace(/ /g, "-")}@example.test`;
    const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
    const found = list.users.find((one) => one.email === email);
    const user =
        found ?? (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

    await admin().from("stamp_cards").delete().eq("user_id", user.id);
    await admin().from("offer_redemptions").delete().eq("user_id", user.id);
    await admin().from("reward_vouchers").delete().eq("user_id", user.id);
    await admin().from("business_followers").delete().eq("user_id", user.id);

    const { data: programs } = await admin()
        .from("stamp_card_programs")
        .select("id, stamps_required")
        .eq("is_active", true)
        .is("closed_at", null)
        .limit(2);

    const card = (program: { id: string; stamps_required: number }, stamps: number, daysAgo: number) =>
        admin().from("stamp_cards").insert({
            program_id: program.id,
            user_id: user.id,
            stamps,
            last_stamped_at: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
        });

    if (holds === "only cards on the go") {
        await card(programs![0], 1, 1);
        await card(programs![1], 2, 2);
    }

    if (holds === "everything") {
        // One full card and one on the go.
        await card(programs![0], programs![0].stamps_required, 5);
        await card(programs![1], 1, 1);

        // Three ready offers, so the full card plus three offers is
        // four things for a section that shows three.
        const today = new Date().toISOString().slice(0, 10);
        const { data: offers } = await admin()
            .from("offers")
            .select("id, expires_at")
            .eq("approval_status", "approved")
            .is("plan_paused_at", null)
            .limit(12);

        const live = (offers ?? []).filter((offer) => !offer.expires_at || offer.expires_at >= today);

        for (const offer of live.slice(0, 3)) {
            await admin().from("offer_redemptions").insert({ user_id: user.id, offer_id: offer.id });
        }
    }

    await signInWithCode(page, email, "/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");

    return user;
}

test("a reward-ready card and ready offers share Ready to use, cards first", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerHolding("everything", page);

    const ready = page.getByRole("list", { name: "Ready to use" });
    await expect(ready).toBeVisible();

    // The card leads, whatever its last stamp: a reward waiting is
    // the thing to act on.
    const first = ready.locator("li").first();
    await expect(first).toContainText("Reward ready");
    await expect(first).toContainText("Card full. Show this when you pay.");

    // And the offers behind it ask for the same thing.
    await expect(ready.getByRole("link", { name: "Show it when you pay" }).first()).toBeVisible();
});

test("a fourth ready thing is behind the link, not on the home", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const user = await aCustomerHolding("everything", page);

    // One full card and three ready offers is four.
    const { count } = await admin()
        .from("offer_redemptions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .is("used_at", null);

    expect(count).toBe(3);

    const ready = page.getByRole("list", { name: "Ready to use" });
    await expect(ready.locator("li")).toHaveCount(3);

    // The fourth is on the page the link goes to.
    await page.getByRole("link", { name: "All your offers" }).click();
    await expect(page).toHaveURL(/\/dashboard\/offers$/);

    // All three of them, where the home showed the card and two.
    await expect(page.getByRole("list", { name: "Offers ready to use" }).locator("li")).toHaveCount(3);
});

test("a section with nothing in it is not drawn", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerHolding("only cards on the go", page);

    await expect(page.getByRole("heading", { name: "Stamp cards on the go" })).toBeVisible();

    // No heading, no link, no empty box for the two that have
    // nothing in them.
    await expect(page.getByRole("heading", { name: "Ready to use" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "From places you follow" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "All your offers" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "All your places" })).toHaveCount(0);

    // And the line above says there is nothing to use.
    await expect(page.getByText("Nothing waiting just now.")).toBeVisible();
});

test("a brand-new customer still gets the page that says how it fills up", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerHolding("nothing at all", page);

    // 216 and 217, unchanged by this rebuild.
    await expect(page.getByRole("heading", { name: "Get your first one" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ready to use" })).toHaveCount(0);
});

test("a stamp added elsewhere lands on the home without a reload", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const user = await aCustomerHolding("only cards on the go", page);

    const going = page.getByRole("list", { name: "Stamp cards on the go" });
    await expect(going.getByText("1 of")).toBeVisible();

    const { data: card } = await admin()
        .from("stamp_cards")
        .select("id, stamps")
        .eq("user_id", user.id)
        .eq("stamps", 1)
        .single();

    await admin()
        .from("stamp_cards")
        .update({ stamps: card!.stamps + 1, last_stamped_at: new Date().toISOString() })
        .eq("id", card!.id);

    await expect(page.getByText("2 of")).toBeVisible({ timeout: 20_000 });
});
