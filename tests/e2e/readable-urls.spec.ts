import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH } from "../global-setup";

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

// A shop's page is its handle now (20270327090000). Every other address
// it has ever had -- the uuid a printed QR code carries, a name it has
// since changed, its own slug -- is a permanent redirect to that one
// page, because two addresses for the same shop is the thing the handle
// was brought in to stop.
test("a business page lives at its handle, and every old link redirects permanently", async ({ page, request }) => {
    const { businessId, businessSlug } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    expect(businessSlug).toMatch(/^e2e-test-business(-[a-z0-9-]+)?-[a-z0-9]{6}$/);
    const id = businessSlug.slice(-6);

    // Read rather than built: a trigger issues it, and a reserved name
    // falls back to shop-<id>, so the test must not guess it.
    const { data: current } = await admin()
        .from("business_handles")
        .select("handle")
        .eq("business_id", businessId)
        .eq("is_current", true)
        .single();
    const home = `/@${current!.handle}`;

    // The old /businesses/<uuid> links (printed QR codes use these).
    const old = await request.get(`/businesses/${businessId}?ref=qr`, { maxRedirects: 0 });
    expect(old.status()).toBe(308);
    expect(old.headers()["location"], "the query survives the redirect").toBe(`${home}?ref=qr`);

    // An outdated name or area with the right id, e.g. after a rename.
    const renamed = await request.get(`/businesses/old-name-somewhere-${id}`, { maxRedirects: 0 });
    expect(renamed.status()).toBe(308);
    expect(renamed.headers()["location"]).toBe(home);

    // And its own slug, which is an old address like all the others.
    const named = await request.get(`/businesses/${businessSlug}`, { maxRedirects: 0 });
    expect(named.status()).toBe(308);
    expect(named.headers()["location"]).toBe(home);

    await page.goto(home);
    await expect(page.getByRole("heading", { name: "E2E Test Business" })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${home}$`));
});

test("offer addresses include the business name, and old ones redirect", async ({ page, request }) => {
    const { claimOfferSlug } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    expect(claimOfferSlug).toMatch(/^e2e-test-business-[a-z0-9-]+-[a-z0-9]{6}$/);

    const renamed = await request.get(`/offers/an-old-title-${claimOfferSlug.slice(-6)}`, { maxRedirects: 0 });
    expect(renamed.status()).toBe(308);
    expect(renamed.headers()["location"]).toBe(`/offers/${claimOfferSlug}`);

    // Offers created before readable addresses keep working.
    const { data: offer } = await admin().from("offers").select("id").eq("slug", claimOfferSlug).single();
    const legacy = `e2e-legacy-offer-${Date.now().toString(16).slice(-6)}`;
    await admin().from("offer_slug_history").insert({ slug: legacy, offer_id: offer!.id });

    try {
        const old = await request.get(`/offers/${legacy}`, { maxRedirects: 0 });
        expect(old.status()).toBe(308);
        expect(old.headers()["location"]).toBe(`/offers/${claimOfferSlug}`);

        await page.goto(`/offers/${legacy}`);
        await page.waitForURL(`**/offers/${claimOfferSlug}`);
    } finally {
        await admin().from("offer_slug_history").delete().eq("slug", legacy);
    }
});

test("an unknown business address shows the not-found page", async ({ page }) => {
    for (const path of ["/businesses/no-such-business-here", "/businesses/00000000-0000-4000-8000-000000000000"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: /couldn.t find that place/ }), path).toBeVisible();
    }
});

// The pages someone lands on when a deal or a place has gone: they sit
// in the normal page flow rather than filling the viewport, so on a
// phone the words are not pushed below the fold by empty space.
test("a missing offer gets a page that fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/offers/this-offer-does-not-exist");

    const heading = page.getByRole("heading", { name: /couldn.t find that deal/ });
    await expect(heading).toBeVisible();

    // Above the fold, with the first action reachable without scrolling.
    const box = (await heading.boundingBox())!;
    expect(box.y, "the headline is on the first screen").toBeLessThan(400);
    await expect(page.getByRole("button", { name: "Browse all deals" })).toBeInViewport();

    // Nothing spills sideways: the illustration is rotated and it would
    // be easy to push the page wider than the screen.
    const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
    ]);
    expect(scrollWidth, "no sideways scroll").toBe(innerWidth);
});

test("a missing business gets one too", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/businesses/no-such-business-here");

    const heading = page.getByRole("heading", { name: /couldn.t find that place/ });
    await expect(heading).toBeVisible();

    const box = (await heading.boundingBox())!;
    expect(box.y, "the headline is on the first screen").toBeLessThan(400);
    await expect(page.getByRole("button", { name: "Browse local businesses" })).toBeInViewport();

    const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
    ]);
    expect(scrollWidth, "no sideways scroll").toBe(innerWidth);
});
