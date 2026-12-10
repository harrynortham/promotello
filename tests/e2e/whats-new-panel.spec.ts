import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { signInWithCode } from "../sign-in";

// What's new, as a panel over the page somebody is already on
// (mockup 229).

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

async function aCustomerWith(
    what: "some news" | "nothing",
    page: Parameters<typeof signInWithCode>[0],
) {
    const email = `whats-new-${what.replace(/ /g, "-")}@example.test`;
    const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
    const found = list.users.find((one) => one.email === email);
    const user =
        found ?? (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

    await admin().from("notifications").delete().eq("user_id", user.id);

    if (what === "some news") {
        const { data: places } = await admin()
            .from("businesses")
            .select("id, name")
            .eq("approval_status", "approved")
            .limit(1);

        const rows = [
            {
                type: "reward_ready",
                title: "Your free coffee is ready",
                body: "Your card is full. Show it when you pay.",
                href: "/dashboard/stamp-cards",
                business_id: places![0].id,
                created_at: ago(20),
                read_at: null,
            },
            {
                type: "payment_failed",
                title: "We couldn't take the payment",
                body: "Your card was declined.",
                href: "/business/dashboard",
                business_id: places![0].id,
                created_at: ago(60 * 40),
                read_at: ago(60 * 30),
            },
        ];

        for (const [at, row] of rows.entries()) {
            await admin()
                .from("notifications")
                .insert({ ...row, user_id: user.id, dedupe_key: `e2e-whats-new-${at}-${Date.now()}` });
        }
    }

    await signInWithCode(page, email, "/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");

    return user;
}

async function openPanel(page: Parameters<typeof signInWithCode>[0]) {
    await page.locator('[aria-label^="Your account"]').first().click();

    // A menu item where there is room, a plain link in the sheet on a
    // phone. Matched together rather than counted first: count() does
    // not wait, so asking before the menu has drawn itself takes the
    // other branch and then waits out the test on something that was
    // never going to be there.
    await page
        .locator('[role="menuitem"], [role="dialog"] a')
        .filter({ hasText: /What.s new/ })
        .first()
        .click();

    const panel = page.getByRole("dialog", { name: "What's new" });
    await expect(panel).toBeVisible();

    return panel;
}

test("it opens over the page, and nobody is sent anywhere", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("some news", page);

    const panel = await openPanel(page);

    // Still on the page it was opened from (229).
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(panel.getByText("Your free coffee is ready")).toBeVisible();

    // New above Earlier.
    await expect(panel.getByText("New", { exact: true })).toBeVisible();
    await expect(panel.getByText("Earlier", { exact: true })).toBeVisible();
});

test("only the kind that asks for something carries a button", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("some news", page);

    const panel = await openPanel(page);

    // The payment one asks; the reward one does not.
    await expect(panel.getByText("What to do")).toHaveCount(1);
});

test("Escape closes it and the avatar gets the focus back", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("some news", page);

    const panel = await openPanel(page);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);

    const back = await page.evaluate(() =>
        (document.activeElement?.getAttribute("aria-label") ?? "").startsWith("Your account"),
    );

    expect(back, "focus is back on the avatar").toBe(true);
});

test("tapping a row marks it read and opens what it is about", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const user = await aCustomerWith("some news", page);

    const panel = await openPanel(page);
    await expect(panel.locator('[aria-label="Not read yet"]')).toHaveCount(1);

    await panel.getByText("Your free coffee is ready").click();
    await expect(page).toHaveURL(/\/dashboard\/stamp-cards$/);

    await expect(async () => {
        const { count } = await admin()
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user.id)
            .is("read_at", null);

        expect(count).toBe(0);
    }).toPass({ timeout: 15_000 });
});

test("Mark all read clears them, and then offers itself no more", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("some news", page);

    const panel = await openPanel(page);
    await panel.getByRole("button", { name: "Mark all read" }).click();

    await expect(panel.locator('[aria-label="Not read yet"]')).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Mark all read" })).toHaveCount(0);
});

test("with nothing in it, it says so and offers nothing to mark", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("nothing", page);

    const panel = await openPanel(page);

    await expect(panel.getByText(/You.re all caught up/)).toBeVisible();
    await expect(panel.getByText(/Nothing new\. We.ll put it here when there is\./)).toBeVisible();
    await expect(panel.getByRole("button", { name: "Mark all read" })).toHaveCount(0);
});

test("a customer with no place sees no chips", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("some news", page);

    const panel = await openPanel(page);

    await expect(panel.getByRole("group", { name: "Show" })).toHaveCount(0);
});

test("the full list draws the same rows, and the panel links to it", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWith("some news", page);

    const panel = await openPanel(page);
    await panel.getByRole("link", { name: "See everything" }).click();

    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByText("Your free coffee is ready")).toBeVisible();
    await expect(page.locator('[data-slot="notification"]')).toHaveCount(2);
});
