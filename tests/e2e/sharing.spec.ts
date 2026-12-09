import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

// Sharing an offer is still one way out of the offers list, in two
// steps: View opens the offer's own public page, and the sharing is
// there.
//
// That button said "Share it" and shared nothing itself -- no sheet, no
// links, no copy -- which read as a broken button rather than a
// signpost. It says View now, which is what it does. The journey is
// unchanged and is what this test walks; what is lost is the only
// mention of sharing on the offers list, so if that matters the answer
// is a real share control there, not a label pointing at one.
//
// The business-side sheet that used to sit on the list -- with the
// link, WhatsApp and a view count -- went with the restyle; Today has
// a "Share your page" panel, which is the whole page rather than one
// offer, and the per-offer figures are on its analytics.
test("businesses can share an offer from their offers list", async ({ browser, request }) => {
    const { businessId, claimOfferSlug } = state();
    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    await page.goto(`/business/${businessId}/offers`);
    await page
        .getByRole("article")
        .filter({ hasText: "E2E Claim Test Offer" })
        .first()
        .getByRole("link", { name: "View", exact: true })
        .click();

    // The offer as a customer reads it, where the sharing lives.
    await page.waitForURL(`**/offers/${claimOfferSlug}`, { timeout: 20_000 });
    await page.getByRole("button", { name: "Share with a friend" }).click();

    // Every link somebody shares is tagged, so a view arriving from one
    // can be told from a view that came off a search.
    const whatsapp = page.locator('a[href^="https://wa.me/"]');
    await expect(whatsapp).toBeVisible();
    expect(decodeURIComponent((await whatsapp.getAttribute("href")) ?? "")).toContain("?ref=share");

    for (const image of ["story-image", "post-image"]) {
        const response = await request.get(`/offers/${claimOfferSlug}/${image}`);
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("image/png");
    }
});

test("offer pages have a share button and a link preview image", async ({ page }) => {
    const { claimOfferSlug } = state();

    await page.goto(`/offers/${claimOfferSlug}`);
    await expect(page.getByRole("button", { name: "Share with a friend" })).toBeVisible();

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(ogImage).toContain("opengraph-image");
    const response = await page.request.get(new URL(ogImage!).pathname + new URL(ogImage!).search);
    expect(response.headers()["content-type"]).toContain("image/png");
});

test("visits from shared links are counted as shares", async ({ browser }) => {
    const { businessId, claimOfferSlug } = state();
    const since = new Date().toISOString();

    const visitor = await (await browser.newContext()).newPage();
    const recorded = visitor.waitForResponse((response) => response.url().includes("/rpc/record_page_view"));
    await visitor.goto(`/offers/${claimOfferSlug}?ref=share`);
    expect((await recorded).ok()).toBe(true);

    const { data } = await admin()
        .from("page_views")
        .select("source")
        .eq("business_id", businessId)
        .gte("viewed_at", since);
    expect(data?.some((row) => row.source === "share")).toBe(true);
});
