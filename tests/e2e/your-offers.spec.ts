import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { signInWithCode } from "../sign-in";

// The three offers pages (77, 220) and the two nothing-here states
// (157, 158).

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });


// Their own customer, signed in through the real form. The suite
// shares one customer whose pre-claimed offer redeem-offer.spec.ts
// scans, and emptying that wallet to see an empty page is how this
// spec would break two others.
async function aCustomerWho(
    holds: "nothing" | "only used" | "one of each",
    page: Parameters<typeof signInWithCode>[0],
) {
    const email = `offers-${holds.replace(/ /g, "-")}@example.test`;
    const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
    const found = list.users.find((one) => one.email === email);
    const user =
        found ??
        (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

    await admin().from("offer_redemptions").delete().eq("user_id", user.id);

    if (holds !== "nothing") {
        const today = new Date().toISOString().slice(0, 10);
        const { data: offers } = await admin()
            .from("offers")
            .select("id, expires_at")
            .eq("approval_status", "approved")
            .is("plan_paused_at", null)
            .limit(12);

        const live = (offers ?? []).filter((offer) => !offer.expires_at || offer.expires_at >= today);

        // One to use, and for "one of each" a second left ready, so
        // the counts under the chips are this customer's own and not
        // a number another spec can move.
        const wanted = holds === "one of each" ? 2 : 1;

        for (const [at, offer] of live.slice(0, wanted).entries()) {
            const { data: row } = await admin()
                .from("offer_redemptions")
                .insert({ user_id: user.id, offer_id: offer.id })
                .select("id")
                .single();

            if (at === 0) {
                await admin()
                    .from("offer_redemptions")
                    .update({ used_at: new Date().toISOString() })
                    .eq("id", row!.id);
            }
        }
    }

    await signInWithCode(page, email, "/dashboard/offers");

    return user;
}

test("the three pages each carry their own offers, and the counts say how many", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();

    // Its own customer, holding one ready and one used. It read the
    // shared customer's live counts before, which another spec in a
    // full run marks used between the read and the page.
    await aCustomerWho("one of each", page);

    // The page they are on says so, for a screen reader.
    await expect(page.getByRole("link", { name: "Ready (1)" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "Used (1)" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ran out (0)" })).toBeVisible();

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
