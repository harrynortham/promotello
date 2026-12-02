import { test, expect, type Browser } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";
import { enterSignInCode } from "../sign-in";

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = () => createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, options);
const password = "E2e-Handover-Pass-123!";

async function createUser(prefix: string) {
    const email = `e2e-${prefix}-${Date.now()}@test.internal`;
    const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true });
    expect(error).toBeNull();
    return { id: data.user!.id, email };
}

async function signIn(browser: Browser, email: string, next: string) {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`/login?next=${encodeURIComponent(next)}&email=${encodeURIComponent(email)}`);
    await expect(page.locator("#login-email")).toHaveValue(email);
    await enterSignInCode(page, email);
    return page;
}

test("a business set up for someone is handed over to its owner", async ({ browser }) => {
    const { businessUserId } = state();

    // A business the test user set up "for" someone else.
    const { data: business } = await admin()
        .from("businesses")
        .insert({ name: "E2E Handover Cafe", category: "Testing", approval_status: "approved", created_by: businessUserId })
        .select("id")
        .single();
    await admin().from("business_members").insert({ business_id: business!.id, user_id: businessUserId, role: "owner" });
    const owner = await createUser("owner");

    try {
        const setter = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await setter.goto(`/business/${business!.id}/team`);
        await setter.locator("#ownerEmail").fill(owner.email);
        await setter.getByRole("button", { name: "Send hand-over" }).click();
        await expect(setter.getByText("Hand-over ready")).toBeVisible({ timeout: 10_000 });

        const link = await setter.locator("code").first().textContent();
        const invitePath = new URL(link!).pathname;

        // The owner opens the link signed out, signs in, and accepts.
        const ownerPage = await (await browser.newContext()).newPage();
        await ownerPage.goto(invitePath);
        await expect(ownerPage.getByRole("heading", { name: "Take over E2E Handover Cafe" })).toBeVisible();

        const signedIn = await signIn(browser, owner.email, invitePath);
        await signedIn.waitForURL(`**${invitePath}`);
        await signedIn.getByRole("button", { name: "Become the owner" }).click();
        await signedIn.waitForURL(`**/business/${business!.id}?welcome=1`, { waitUntil: "commit" });

        const { data: members } = await admin()
            .from("business_members")
            .select("user_id, role")
            .eq("business_id", business!.id);
        expect(members).toEqual([{ user_id: owner.id, role: "owner" }]);
    } finally {
        await admin().from("businesses").delete().eq("id", business!.id);
        await admin().auth.admin.deleteUser(owner.id);
    }
});

// An offer goes up when the shop presses publish (837c9cd, migration
// 20270401090000). What a business still cannot do is decide its own
// offer's standing: the insert policy pins approval_status to
// approved, and nothing can move it afterwards. Those are the two
// halves -- live at once, and never self-rejected or self-suspended.
//
// This used to read "every offer waits for review, whatever the
// business's plan", which was the rule until that migration. A paid
// plan still buys more offers and more reach rather than a way past
// anything.
test("a business cannot decide its own offer's standing", async () => {
    const { businessId, businessEmail, testPassword, businessUserId } = state();

    const owner = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, options);
    await owner.auth.signInWithPassword({ email: businessEmail, password: testPassword });

    const offer = (business: string, label: string) => ({
        business_id: business,
        created_by: businessUserId,
        slug: `e2e-review-${label}-${Date.now()}`,
        title: `E2E Review ${label}`,
        category: "Testing",
        discount: "5% off",
        description: "Review test.",
        availability: "Any time",
        expires_at: "2030-12-31",
        terms: "For automated tests only.",
        approval_status: "approved",
    });

    // Published by the shop, live from the moment it lands.
    const { data: live, error: liveError } = await owner
        .from("offers")
        .insert(offer(businessId, "live"))
        .select("id")
        .single();
    expect(liveError).toBeNull();

    const { data: liveRow } = await admin()
        .from("offers")
        .select("approval_status")
        .eq("id", live!.id)
        .single();
    expect(liveRow!.approval_status, "live when they press publish").toBe("approved");

    // Anything else is refused at the door: a business cannot park its
    // own offer in the queue, or mark it rejected, to make the numbers
    // or the limits read differently.
    for (const standing of ["pending", "rejected", "suspended"]) {
        const { error } = await owner
            .from("offers")
            .insert({ ...offer(businessId, standing), approval_status: standing });

        expect(error, `a business must not write ${standing}`).not.toBeNull();
    }

    // Nor afterwards.
    const { error: moved } = await owner
        .from("offers")
        .update({ approval_status: "rejected" })
        .eq("id", live!.id);
    expect(moved, "nor change it once it is up").not.toBeNull();

    await admin().from("offers").delete().eq("id", live!.id);
});

test("signed-in users skip the login and sign-up pages", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/signup?next=/account");
    await expect(page).toHaveURL(/\/account$/);
});

test("customers can delete their own account", async ({ browser }) => {
    const user = await createUser("delete");

    const page = await signIn(browser, user.email, "/account/privacy");
    await page.waitForURL("**/account/privacy");
    await page.locator("#confirm-delete").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.waitForURL((current) => current.pathname === "/", { waitUntil: "commit" });

    const { data } = await admin().auth.admin.getUserById(user.id);
    expect(data.user).toBeNull();
});

test("owners with a subscription must cancel before deleting their account", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
    await page.goto("/account/privacy");
    // Mockup 138 counts them: "First, sort out 1 business."
    await expect(page.getByText(/First, sort out \d+ business/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete my account" })).toBeDisabled();
});
