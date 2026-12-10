import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { CUSTOMER_AUTH, STATE_PATH } from "../global-setup";

// The customer's Places page (mockups 78 and 161): the list, the
// per-place switch, and the "New offer" label.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

async function followingNothing(userId: string) {
    await admin().from("business_followers").delete().eq("user_id", userId);
}

// Never delete this customer's redemptions wholesale: global-setup
// pre-claims one and puts its code in the state file, and
// redeem-offer.spec.ts is the spec that scans it. Taking that row
// out leaves a later spec with nothing to find.

test("following none is the page that says how to start", async ({ browser }) => {
    const { customerUserId } = state();
    await followingNothing(customerUserId);

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.goto("/dashboard/places");

    await expect(page.getByRole("heading", { name: "You’re not following anywhere yet" })).toBeVisible();
    await expect(page.getByText("Scan the QR code on its poster, then tap Follow.")).toBeVisible();
    await expect(page.getByText("Already got a stamp card somewhere?")).toBeVisible();

    // No list, and nothing about unfollowing: there is nothing to
    // unfollow.
    await expect(page.getByText("To stop following a place")).toHaveCount(0);
});

test("following somewhere lists it, with its handle and a way through", async ({ browser }) => {
    const { customerUserId, businessId } = state();
    await followingNothing(customerUserId);
    await admin().from("business_followers").insert({ user_id: customerUserId, business_id: businessId });

    const { data: business } = await admin()
        .from("businesses")
        .select("name, business_handles ( handle, is_current )")
        .eq("id", businessId)
        .single();
    const handle = (business!.business_handles as { handle: string; is_current: boolean }[]).find(
        (one) => one.is_current,
    )!.handle;

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await page.goto("/dashboard/places");

        await expect(page.getByText(business!.name, { exact: true })).toBeVisible();
        await expect(page.getByText("To stop following a place, open its page and tap Following.")).toBeVisible();

        // The row opens the place's page. It pointed at /@slug until
        // this was rebuilt, which is a 404.
        await page.getByRole("link", { name: new RegExp(business!.name) }).click();
        await expect(page).toHaveURL(new RegExp(`/@${handle}$`));
    } finally {
        await followingNothing(customerUserId);
    }
});

test("the switch here is the one in account settings, both ways round", async ({ browser }) => {
    const { customerUserId, businessId } = state();
    const { data: business } = await admin().from("businesses").select("name").eq("id", businessId).single();
    await followingNothing(customerUserId);
    await admin()
        .from("business_followers")
        .insert({ user_id: customerUserId, business_id: businessId, emails_enabled: true });

    const context = await browser.newContext({ storageState: CUSTOMER_AUTH });
    const page = await context.newPage();

    try {
        await page.goto("/dashboard/places");

        const here = page.getByRole("switch");
        await expect(here).toHaveAttribute("aria-checked", "true");

        // Off here, off in account settings.
        await here.click();
        await expect(here).toHaveAttribute("aria-checked", "false");
        await expect
            .poll(async () => {
                const { data } = await admin()
                    .from("business_followers")
                    .select("emails_enabled")
                    .eq("user_id", customerUserId)
                    .eq("business_id", businessId)
                    .single();
                return data?.emails_enabled;
            })
            .toBe(false);

        const settings = await context.newPage();
        await settings.goto("/account/emails");

        // The one in this place's row. The first switch on that page
        // is the global "emails about places you follow", and the id
        // belongs to the hidden input rather than the switch.
        const there = settings
            .getByRole("listitem")
            .filter({ hasText: business!.name })
            .getByRole("switch");
        await expect(there).toHaveAttribute("aria-checked", "false");

        // And back on from there, which this page reads.
        await there.click();
        await expect(there).toHaveAttribute("aria-checked", "true");

        await page.reload();
        await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    } finally {
        await followingNothing(customerUserId);
    }
});

test("New offer shows on a place with one to take, and goes when it is taken", async ({ browser }) => {
    const { customerUserId, businessId } = state();
    await followingNothing(customerUserId);

    // Somewhere other than the shared business: this customer is
    // holding a pre-claimed offer from that one before the suite
    // starts, so it would never have anything left to take.
    const today = new Date().toISOString().slice(0, 10);
    const { data: candidates } = await admin()
        .from("offers")
        .select("id, business_id, expires_at, businesses!inner ( approval_status )")
        .neq("business_id", businessId)
        .eq("approval_status", "approved")
        .is("plan_paused_at", null);

    const live = (candidates ?? []).filter(
        (offer) => !offer.expires_at || offer.expires_at >= today,
    );
    const elsewhere = live[0]?.business_id;
    test.skip(!elsewhere, "no other business with a live offer");

    const theirs = live.filter((offer) => offer.business_id === elsewhere);
    await admin().from("business_followers").insert({ user_id: customerUserId, business_id: elsewhere! });

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await page.goto("/dashboard/places");
        await expect(page.getByText("New offer", { exact: true })).toBeVisible();

        // Taken, so it is no longer something to go and get.
        // All of them: one taken out of two still leaves something
        // to go and get, which is what the label means.
        await admin()
            .from("offer_redemptions")
            .insert(theirs.map((offer) => ({ user_id: customerUserId, offer_id: offer.id })));

        await page.reload();
        await expect(page.getByText("New offer", { exact: true })).toHaveCount(0);
    } finally {
        // Only the rows this test made.
        await admin()
            .from("offer_redemptions")
            .delete()
            .eq("user_id", customerUserId)
            .in("offer_id", theirs.map((offer) => offer.id));
        await followingNothing(customerUserId);
    }
});
