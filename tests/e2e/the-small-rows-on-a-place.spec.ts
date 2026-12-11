import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH } from "../global-setup";
import { signInWithCode } from "../sign-in";

// How an offer and a stamp card look on a place's own page: the small
// rows (230, 231, 232).

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

const inDays = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

// Its own place, so the shared one's offers stay as the specs that
// read them expect.
async function aPlaceWith(offers: number) {
    const name = `E2E Small Rows ${Date.now()}`;
    const { data: business, error: whyNot } = await admin()
        .from("businesses")
        .insert({
            name,
            slug: `e2e-small-${Date.now()}`,
            category: "Cafés & coffee",
            approval_status: "approved",
        })
        .select("id")
        .single();

    expect(whyNot, "seeding the place").toBeNull();

    // A place is given its handle as it is created, and only one may
    // be current, so this reads the one it got rather than adding a
    // second and tripping business_handles_one_current_idx.
    const { data: given } = await admin()
        .from("business_handles")
        .select("handle")
        .eq("business_id", business!.id)
        .eq("is_current", true)
        .single();

    const handle = given!.handle;

    // The Free plan allows one live offer, and these rows are about
    // having several. Placeholder ids: nothing is made in Stripe, the
    // same way tests/global-setup.ts does it.
    await admin().from("subscriptions").insert({
        business_id: business!.id,
        stripe_subscription_id: `sub_small_${Date.now()}`,
        stripe_customer_id: `cus_small_${Date.now()}`,
        status: "active",
    });

    const made: string[] = [];

    for (let at = 0; at < offers; at += 1) {
        const { data: offer, error: noOffer } = await admin()
            .from("offers")
            .insert({
                business_id: business!.id,
                title: `E2E small offer ${at + 1}`,
                description: "One of the small rows.",
                discount: `${10 + at * 5}% off everything`,
                availability: "Any time",
                // Soonest to end first is the order the page shows
                // them in, so these are seeded out of order.
                expires_at: inDays(40 - at * 5),
                kind: "percent_off",
                kind_value: 10 + at * 5,
                slug: `${handle}-offer-${at + 1}`,
            })
            .select("id")
            .single();

        expect(noOffer, "seeding an offer").toBeNull();
        made.push(offer!.id);
    }

    const { data: program } = await admin()
        .from("stamp_card_programs")
        .insert({
            business_id: business!.id,
            name: `E2E small card ${Date.now()}`,
            stamps_required: 10,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    return { businessId: business!.id, handle, offers: made, programId: program!.id };
}

async function tidy(businessId: string) {
    await admin().from("businesses").delete().eq("id", businessId);
}

test("signed out, each kind sits under its own label", async ({ page }) => {
    const place = await aPlaceWith(2);

    try {
        await page.goto(`/@${place.handle}`);

        await expect(page.getByText("Offers · 2 on now")).toBeVisible();
        await expect(page.getByText("Stamp card", { exact: true })).toBeVisible();

        const rows = page.locator('article[aria-label^="Offer:"]');
        await expect(rows).toHaveCount(2);

        // 232's words for an offer nobody has taken yet.
        await expect(rows.first().getByRole("link", { name: "Grab it" })).toBeVisible();

        // And the card invites somebody to start one.
        await expect(
            page.locator('article[aria-label^="Stamp card:"]').getByRole("link", { name: "Start my card" }),
        ).toBeVisible();
    } finally {
        await tidy(place.businessId);
    }
});

test("soonest to end first, and the fourth opens in place", async ({ page }) => {
    const place = await aPlaceWith(5);

    try {
        await page.goto(`/@${place.handle}`);

        const rows = page.locator('article[aria-label^="Offer:"]');
        await expect(rows).toHaveCount(3);

        // Seeded 40, 35, 30, 25, 20 days out; the soonest three show.
        await expect(rows.first()).toContainText("30% off everything");

        const more = page.getByRole("button", { name: "Show 2 more offers" });
        await expect(more).toBeVisible();

        await more.click();

        await expect(rows).toHaveCount(5);
        // In place: no new page, and the button has done its job.
        await expect(page).toHaveURL(new RegExp(`/@${place.handle}$`));
        await expect(more).toHaveCount(0);
    } finally {
        await tidy(place.businessId);
    }
});

test("an offer this visitor holds says so, and offers nothing twice", async ({ browser }) => {
    const place = await aPlaceWith(1);
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();

    try {
        const email = `small-rows-holder@example.test`;
        const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
        const found = list.users.find((one) => one.email === email);
        const user =
            found ?? (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

        await admin()
            .from("offer_redemptions")
            .insert({ user_id: user.id, offer_id: place.offers[0] });

        await signInWithCode(page, email, `/@${place.handle}`);

        const row = page.locator('article[aria-label^="Offer:"]').first();

        await expect(row).toContainText("Ready to use");
        await expect(row.getByRole("link", { name: "Open it" })).toBeVisible();
        await expect(row.getByRole("link", { name: "Grab it" })).toHaveCount(0);
    } finally {
        await tidy(place.businessId);
    }
});

// Production, 11 Dec 2026: a place with no cover photo had the label
// over its offers behind the navigation bar. The right column was
// pulled up 14px to start under the cover, and with no cover the
// column begins at the header's bottom edge.
test("with no cover photo, the right column clears the navigation bar", async ({ page }) => {
    const place = await aPlaceWith(1);

    try {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/@${place.handle}`);

        const label = page.getByText(/Offers · \d+ on now/);
        await expect(label).toBeVisible();

        const clear = await page.evaluate(() => {
            const header = document.querySelector("header")!.getBoundingClientRect();
            const said = [...document.querySelectorAll("span")].find((one) =>
                /Offers ·/.test(one.textContent ?? ""),
            )!;

            return said.getBoundingClientRect().top - header.bottom;
        });

        expect(clear, "the label sits below the header, not behind it").toBeGreaterThanOrEqual(0);
    } finally {
        await tidy(place.businessId);
    }
});

test("an offer with none left is still shown, and is not counted as on", async ({ page }) => {
    const place = await aPlaceWith(2);

    try {
        await admin()
            .from("offers")
            .update({ max_redemptions: 1, redemption_count: 1 })
            .eq("id", place.offers[0]);

        await page.goto(`/@${place.handle}`);

        // Shown, because somebody who scanned its poster is owed the
        // reason -- but not promised in the count above it.
        await expect(page.getByText("Offers · 1 on now")).toBeVisible();

        const gone = page.locator('article[aria-label^="Offer:"]').filter({ hasText: "None left" });

        await expect(gone).toHaveCount(1);
        await expect(gone.getByRole("link")).toHaveCount(0);
    } finally {
        await tidy(place.businessId);
    }
});
