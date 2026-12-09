import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";
import { codeFor } from "../sign-in";
import { BRAND_INK } from "../../lib/brand";
import { closeOpenCards } from "../stamp-card-helpers";

test.use({ storageState: BUSINESS_AUTH });


// Making a poster is three steps now (mockups 100 to 102), so the
// tests walk them rather than filling one form. The target is chosen
// by its heading, which is what a business reads.
const TARGET_HEADING: Record<string, string> = {
    business: "See your page",
    offer: "Grab an offer",
    stamp_card: "Start a stamp card",
    follow: "Follow your place",
    review: "Leave a review",
};

async function openBuilder(page: import("@playwright/test").Page, businessId: string) {
    await page.goto(`/business/${businessId}/posters/new`);
    await expect(page.getByRole("heading", { name: "What's this poster for?" })).toBeVisible({
        timeout: 20_000,
    });
}

// Step one: pick what it opens. An offer also picks which one.
async function pickTarget(
    page: import("@playwright/test").Page,
    target: string,
    offerId?: string,
) {
    const heading = TARGET_HEADING[target] ?? TARGET_HEADING.business;
    await page.getByRole("button", { name: new RegExp(heading) }).click();

    if (offerId) {
        await page.selectOption("#n-offer", offerId);
    }

    await page.getByRole("button", { name: "Next: make it yours" }).click();
    await expect(page.locator("#n-name")).toBeVisible({ timeout: 15_000 });
}

// The whole thing, for the tests that only care that a poster exists.
async function makePoster(
    page: import("@playwright/test").Page,
    businessId: string,
    label: string,
    target = "business",
    offerId?: string,
) {
    await openBuilder(page, businessId);
    await pickTarget(page, target, offerId);
    await page.locator("#n-name").fill(label);
    await page.getByRole("button", { name: "Save and print" }).click();
}

// "#151412" as the browser reports it back.
const rgbOf = (hex: string) => {
    const n = parseInt(hex.replace("#", ""), 16);
    return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

test("business owner can create a QR code, print its poster and see scans", async ({ page, request }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await makePoster(page, businessId, "Front window");

    await expect(page.getByRole("heading", { name: "Print it" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Saved as .Front window./)).toBeVisible();

    // The short link printed on the poster. On a sheet it is ink, not
    // an anchor -- nobody taps a poster.
    const db = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    const { data: made } = await db
        .from("qr_codes")
        .select("id, code")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(1);

    const code = made?.[0]?.code as string;
    const madeId = made?.[0]?.id as string;
    expect(code).toMatch(/^[a-z0-9]{8}$/);
    await expect(page.getByText(new RegExp(`/q/${code}`))).toBeVisible();

    // A scan redirects to the business page, tagged as a QR visit.
    const scan = await request.get(`/q/${code}`, { maxRedirects: 0 });
    expect(scan.status()).toBe(307);
    expect(scan.headers()["location"]).toContain(`/businesses/${businessId}?ref=qr`);

    // Mockup 99 counts the week and the total on the row, which is
    // what a business asks of a poster.
    await page.goto(`/business/${businessId}/posters`);
    const row = page.locator("li").filter({ hasText: "Front window" }).first();
    await expect(row.getByText("scans this week")).toBeVisible({ timeout: 20_000 });
    await expect(row.getByText("1 in all")).toBeVisible();

    // The printable poster shows the code and a print button.
    await page.goto(`/poster/${madeId}`);
    await expect(page.getByText("Point your phone camera here")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();

    // Made is not printed: nothing is recorded until the poster is
    // actually printed or saved, which is what the dashboard checklist and
    // the onboarding funnel both count.
    const codeId = madeId;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const before = await admin.from("qr_codes").select("poster_printed_at").eq("id", codeId).single();
    expect(before.error?.message ?? "", "apply the onboarding funnel migration first").not.toMatch(
        /poster_printed_at/,
    );
    expect(before.data?.poster_printed_at, "making a code prints nothing").toBeNull();

    // Printing is a browser dialog, so the page's own print handler is
    // what the test presses — the same one ⌘P reaches.
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));

    await expect
        .poll(async () => {
            const { data } = await admin.from("qr_codes").select("poster_printed_at").eq("id", codeId).single();
            return data?.poster_printed_at ?? null;
        }, { timeout: 15_000 })
        .not.toBeNull();

    // And that is what ticks the poster step on Today: a finished step
    // is struck through. One name now, whatever the poster opens --
    // what it is aimed at is in the link rather than the words
    // (20270408090000, docs/restyle/mockups/91).
    await page.goto(`/business/${businessId}`);
    const item = page.getByText("Print a poster for your window");
    await expect(item).toBeVisible({ timeout: 15_000 });
    await expect(item).toHaveClass(/line-through/);
});

test("the database limits Free businesses to one QR code", async () => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } },
    );
    await supabase.auth.signInWithPassword({ email: state.businessEmail, password: state.testPassword });

    const insert = (label: string) =>
        supabase.from("qr_codes").insert({
            business_id: state.freeBusinessId,
            label,
            created_by: state.businessUserId,
        });

    expect((await insert("Till")).error).toBeNull();
    expect((await insert("Table tent")).error?.code).toBe("P0004");
});

// The code on its own, for a menu or a leaflet or a sticker, rather than
// only inside our poster.
test("a business can download its code as an image, and nobody else can", async ({ page, browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const countCodes = () =>
        admin
            .from("qr_codes")
            .select("id", { count: "exact", head: true })
            .eq("business_id", businessId)
            .is("archived_at", null)
            .then(({ count }) => count ?? 0);

    const { data: code } = await admin
        .from("qr_codes")
        .insert({ business_id: businessId, label: "E2E Download" })
        .select("id")
        .single();

    try {
        const before = await countCodes();

        // Downloading is on the print screen (mockup 102), beside
        // Print, rather than on every row of the list.
        await page.goto(`/business/${businessId}/posters/${code!.id}/print`);
        const href = `/business/${businessId}/posters/${code!.id}/image`;
        await expect(
            page.getByRole("link", { name: "Download as an image" }),
        ).toHaveAttribute("href", new RegExp(href.replace(/\//g, "\\/")));

        const png = await page.request.get(href);
        expect(png.status()).toBe(200);
        expect(png.headers()["content-type"]).toBe("image/png");
        // The code is on the end, so two spots called the same thing
        // don't hand back the same file.
        expect(png.headers()["content-disposition"]).toMatch(
            /filename="promotello-qr-e2e-download-[a-z0-9]+\.png"/,
        );
        // A real image, big enough to print rather than a thumbnail.
        expect((await png.body()).length).toBeGreaterThan(5_000);

        const svg = await page.request.get(`${href}?format=svg`);
        expect(svg.headers()["content-type"]).toBe("image/svg+xml");
        expect(await svg.text()).toContain("<svg");

        // Downloading hands back a code that exists; it doesn't make one,
        // which is what the Free plan limits.
        expect(await countCodes(), "no code was created by downloading").toBe(before);

        // It belongs to one business, and isn't public.
        // Signed out for real: a context made inside a test inherits the
        // file's storageState unless it is given one of its own, so this
        // read as the business owner until it was emptied.
        const outsider = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
        expect((await outsider.request.get(href)).status()).toBe(404);
    } finally {
        await admin.from("qr_codes").delete().eq("id", code!.id);
    }
});


// A code for a business that isn't approved yet points at nothing: the
// scan function only matches approved businesses, so the poster in the
// window leads to a dead link. The dashboard says so instead of
// offering the form, and the database refuses the row either way.
test("a business waiting for approval makes its poster anyway, and a scan says so", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const name = `E2E Waiting Business ${Date.now()}`;

    const { data: waiting } = await admin
        .from("businesses")
        .insert({
            name,
            category: "Testing",
            description: "Automated test business — safe to delete.",
            approval_status: "pending",
            created_by: state.businessUserId,
        })
        .select("id")
        .single();

    try {
        await admin.from("business_members").insert({
            business_id: waiting!.id,
            user_id: state.businessUserId,
            role: "owner",
        });

        await page.goto(`/business/${waiting!.id}/posters`);
        await expect(page.getByText("Make it now, put it up when your page is live")).toBeVisible({
            timeout: 10_000,
        });

        // The whole form, and the button with it. Refusing the row was
        // right while there was nothing else to do and wrong once the
        // rest of the dashboard opened
        // (20270125090000_a_poster_is_made_before_the_page_is_live.sql):
        // making the code is most of the work of getting a poster into a
        // window, and it was the one part they could not do.
        // The builder opens for them like anybody else, and says why
        // the code is not live yet.
        await openBuilder(page, waiting!.id);
        await expect(page.getByText(/Make it now, put it up when your page is live/)).toBeVisible();

        await pickTarget(page, "business");
        await expect(page.getByLabel("Where will it go?")).toBeVisible();

        await page.getByLabel("Where will it go?").fill("Front window");
        await page.getByRole("button", { name: "Save and print" }).click();

        await expect
            .poll(
                async () => {
                    const { data } = await admin
                        .from("qr_codes")
                        .select("code")
                        .eq("business_id", waiting!.id);

                    return data?.length ?? 0;
                },
                {
                    timeout: 30_000,
                    message:
                        "supabase/migrations/20270125090000_a_poster_is_made_before_the_page_is_live.sql isn't applied",
                },
            )
            .toBe(1);

        const { data: codes } = await admin
            .from("qr_codes")
            .select("code")
            .eq("business_id", waiting!.id);

        // Nothing is loosened downstream: it opens nothing until the
        // page is read. What a customer standing in the shop gets is a
        // sentence about this business rather than a dead end.
        await page.goto(`/q/${codes![0].code}`);
        await expect(page).toHaveURL(/\/q\/unavailable/);
        await expect(page.getByText(`${name} is coming to Promotello.`)).toBeVisible({
            timeout: 15_000,
        });
    } finally {
        await admin.from("businesses").delete().eq("id", waiting!.id);
    }
});

// An offer still being read can't be pointed at, but leaving it out of
// the list looks like we lost it.
test("an offer waiting for approval is listed, and can't be chosen", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const title = `E2E Pending QR Offer ${Date.now()}`;
    const { data: offer } = await admin
        .from("offers")
        .insert({
            business_id: state.businessId,
            created_by: state.businessUserId,
            slug: `e2e-pending-qr-${Date.now()}`,
            title,
            category: "Testing",
            discount: "5% off",
            description: "An offer still waiting for review.",
            availability: "Available now",
            expires_at: "2030-12-31",
            terms: "For automated tests only.",
            approval_status: "pending",
            redemption_count: 0,
        })
        .select("id")
        .single();

    try {
        await page.goto(`/business/${state.businessId}/posters/new`);
        const option = page.locator(`#n-offer option[value="${offer!.id}"]`);
        await expect(option).toHaveText(`${title} — waiting for approval`, { timeout: 10_000 });
        await expect(option).toBeDisabled();
    } finally {
        await admin.from("offers").delete().eq("id", offer!.id);
    }
});

// A scan that resolves to nothing used to land on the homepage, which
// tells someone standing in a shop with their phone out nothing at all.
test("a code that points at nothing explains itself", async ({ page, request }) => {
    const scan = await request.get("/q/zzzzzzzz", { maxRedirects: 0 });
    expect(scan.status()).toBe(307);
    expect(scan.headers()["location"]).toContain("/q/unavailable");

    await page.goto("/q/unavailable");
    await expect(page.getByRole("heading", { name: "That code isn't live yet." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse local offers" })).toBeVisible();
});

// Printing is what this page is for, and a print dialog is nothing like
// a screen: it drops backgrounds unless asked not to, and it paginates.
// Chromium's print path is the same one behind "Save as PDF" on a Mac.
test("the poster prints as one page at the size that was picked", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: code } = await admin
        .from("qr_codes")
        .insert({ business_id: state.businessId, label: "E2E Print" })
        .select("id")
        .single();

    try {
        // A4 is 595x842pt, A5 is 420x595pt.
        for (const [size, width, height] of [["a4", 595, 842], ["a5", 420, 595]] as const) {
            await page.goto(`/poster/${code!.id}?size=${size}`);

            // The code's own card keeps no shadow on paper: a printer
            // flattens the blur into a grey block over the words.
            await page.emulateMedia({ media: "print" });
            // Tailwind's shadow-none composes to transparent layers
            // rather than the keyword, so ask whether anything would be
            // painted rather than how it is spelled.
            const shadow = await page
                .locator("article div[style*='23em']")
                .evaluate((el) =>
                    getComputedStyle(el)
                        .boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px,? ?/g, "")
                        .trim(),
                );
            expect(shadow, `${size}: nothing is painted around the code`).toBe("");

            // The navy band, the coral pill and the cream paper. A print
            // dialog drops every background unless the page insists.
            const colours = await page
                .locator("article > header")
                .evaluate((el) => getComputedStyle(el).printColorAdjust);
            expect(colours, `${size}: backgrounds are printed`).toBe("exact");

            // preferCSSPageSize: take the size from the page's own @page
            // rule, which is what a print dialog offers as the paper.
            const pdf = await page.pdf({ preferCSSPageSize: true });
            const raw = pdf.toString("latin1");

            const pages = raw.match(/\/Type\s*\/Page[^s]/g) ?? [];
            expect(pages.length, `${size} is one sheet`).toBe(1);

            const box = raw.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/);
            expect(Math.round(Number(box![1])), `${size} width`).toBeGreaterThanOrEqual(width - 2);
            expect(Math.round(Number(box![1])), `${size} width`).toBeLessThanOrEqual(width + 2);
            expect(Math.round(Number(box![2])), `${size} height`).toBeGreaterThanOrEqual(height - 2);
            expect(Math.round(Number(box![2])), `${size} height`).toBeLessThanOrEqual(height + 2);

            await page.emulateMedia({ media: "screen" });
        }
    } finally {
        await admin.from("qr_codes").delete().eq("id", code!.id);
    }
});

// What the poster says follows what the code opens: a code pointed at
// the business page invites people in, a code pointed at an offer sells
// that offer. Before, a business-page code borrowed the newest offer,
// so the preview disagreed with the dropdown above it — and the printed
// sheet went stale in the window when that offer ended.
test("the poster carries the words of whatever the code opens", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: offer } = await admin
        .from("offers")
        .select("id, title, discount, description")
        .eq("business_id", state.businessId)
        .eq("approval_status", "approved")
        .gte("expires_at", new Date().toISOString().slice(0, 10))
        .is("plan_paused_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

    const { data: toBusiness } = await admin
        .from("qr_codes")
        .insert({ business_id: state.businessId, label: "E2E Opens Business" })
        .select("id")
        .single();

    const { data: toOffer } = await admin
        .from("qr_codes")
        .insert({ business_id: state.businessId, label: "E2E Opens Offer", offer_id: offer!.id })
        .select("id")
        .single();

    try {
        // The business page: its own words, and not the newest offer's.
        await page.goto(`/poster/${toBusiness!.id}?size=a4`);
        await expect(
            page.getByRole("heading", { name: "See what's on at E2E Test Business" }),
        ).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(offer!.discount, { exact: true })).toHaveCount(0);
        // "Claim it" has nothing to point at on a poster that opens a
        // list of offers.
        await expect(page.getByText(/Every offer is free to claim/)).toBeVisible();
        await expect(page.getByText(/Claim it free on Promotello/)).toHaveCount(0);

        // An offer: that offer's words, and the claim it carries. The
        // line under the headline is what the offer is, not its title,
        // which is usually the discount said a second time.
        await page.goto(`/poster/${toOffer!.id}?size=a4`);
        await expect(page.getByRole("heading", { name: offer!.discount })).toBeVisible();
        await expect(page.getByText(offer!.description, { exact: true })).toBeVisible();
        await expect(page.getByText(/Claim it free on Promotello/)).toBeVisible();
    } finally {
        await admin.from("qr_codes").delete().eq("id", toBusiness!.id);
        await admin.from("qr_codes").delete().eq("id", toOffer!.id);
    }
});

// The same rule while the code is being made: the preview and the two
// placeholders follow the dropdown rather than always showing an offer.
test("the designer previews what the chosen target will print", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: offer } = await admin
        .from("offers")
        .select("id, title, discount")
        .eq("business_id", state.businessId)
        .eq("approval_status", "approved")
        .gte("expires_at", new Date().toISOString().slice(0, 10))
        .is("plan_paused_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

    await page.goto(`/business/${state.businessId}/posters/new`);

    // The page is what it opens unless told otherwise, so that is what
    // the fields offer and the sheet prints.
    await pickTarget(page, "business");
    await expect(page.locator("#n-eyebrow")).toHaveAttribute("placeholder", "Scan for offers");
    await expect(page.locator("#n-headline")).toHaveAttribute(
        "placeholder",
        "See what's on at E2E Test Business",
    );

    const preview = page.locator("article").first();
    await expect(preview.getByText("See what's on at E2E Test Business")).toBeVisible();

    // Pick an offer and the poster changes with it.
    await page.getByRole("button", { name: /What it's for/ }).click();
    await pickTarget(page, "offer", offer!.id);
    await expect(page.locator("#n-eyebrow")).toHaveAttribute("placeholder", "Exclusive offer");
    await expect(page.locator("#n-headline")).toHaveAttribute("placeholder", offer!.discount);
    await expect(preview.getByText(offer!.discount)).toBeVisible();
});

// The words under the headline are the business's to write: they start
// as the offer's description, and the poster prints what was kept.
test("an offer poster prints the description the business wrote", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: offer } = await admin
        .from("offers")
        .select("id, description, discount")
        .eq("business_id", state.businessId)
        .eq("approval_status", "approved")
        .gte("expires_at", new Date().toISOString().slice(0, 10))
        .is("plan_paused_at", null)
        .limit(1)
        .single();

    const written = "Two scoops for the price of one, every afternoon.";

    const { data: code, error } = await admin
        .from("qr_codes")
        .insert({
            business_id: state.businessId,
            label: "E2E Poster Words",
            offer_id: offer!.id,
            poster_description: written,
        })
        .select("id")
        .single();

    expect(
        error,
        "supabase/migrations/20261206120000_qr_poster_description.sql isn't applied",
    ).toBeNull();

    try {
        await page.goto(`/poster/${code!.id}?size=a4`);
        await expect(page.getByText(written, { exact: true })).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(offer!.description, { exact: true })).toHaveCount(0);
    } finally {
        if (code) await admin.from("qr_codes").delete().eq("id", code.id);
    }
});

// The field only belongs to an offer poster: a business-page poster has
// no description to start from and no line to put one on.
test("the description field appears only for an offer", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: offer } = await admin
        .from("offers")
        .select("id, description")
        .eq("business_id", state.businessId)
        .eq("approval_status", "approved")
        .gte("expires_at", new Date().toISOString().slice(0, 10))
        .is("plan_paused_at", null)
        .limit(1)
        .single();

    // Mockup 101 asks for all three lines whatever the poster points
    // at. What changes is what the sheet prints when one is left
    // empty, which the field shows as its placeholder.
    await openBuilder(page, state.businessId);
    await pickTarget(page, "business");
    await expect(page.locator("#n-detail")).toHaveValue("");

    await page.getByRole("button", { name: /What it's for/ }).click();
    await pickTarget(page, "offer", offer!.id);
    await expect(page.locator("#n-detail")).toHaveAttribute("placeholder", offer!.description);

    // What is typed is what the preview prints.
    const preview = page.locator("article").first();
    await page.locator("#n-detail").fill("Two scoops for one, every afternoon.");
    await expect(preview.getByText("Two scoops for one, every afternoon.")).toBeVisible();

    // Pointing it at the page instead leaves the field empty, with
    // nothing of the offer's left behind in it.
    await page.getByRole("button", { name: /What it's for/ }).click();
    await pickTarget(page, "business");
    await expect(page.locator("#n-detail")).not.toHaveAttribute("placeholder", offer!.description);
});

// The paper size is chosen on the print page, where the sheet is in
// front of you; and the poster stays in view while the form is filled.
// Mockup 101 asks for the paper where the look is chosen, and 102
// lets it be changed again with the sheet in front of you. The poster
// stays in view while the form is filled.
test("the paper is chosen with the look, and the preview stays in view", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.setViewportSize({ width: 1280, height: 760 });
    await openBuilder(page, state.businessId);
    await pickTarget(page, "business");

    // The four the code can print, not the three the mockup drew.
    for (const paper of ["A4", "A5", "Two per sheet", "Four per sheet"]) {
        await expect(page.getByRole("button", { name: paper, exact: true })).toBeVisible();
    }

    const poster = page.locator("article").first();
    const start = (await poster.boundingBox())!.y;

    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(350);

    const label = page.locator("#n-name");
    expect((await label.boundingBox())!.y, "the form scrolled").toBeLessThan(start);
});

test("the list offers the way to a poster, and making one has its own page", async ({ page }) => {
    // Two round trips through the poster form, each with its own
    // compile on a dev server. Thirty seconds is not enough for both.
    test.setTimeout(90_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: existing } = await admin
        .from("qr_codes")
        .select("id")
        .eq("business_id", state.businessId)
        .is("archived_at", null);

    // Start from nothing, and put back whatever was there.
    const parked = (existing ?? []).map((code) => code.id);
    if (parked.length) {
        await admin.from("qr_codes").update({ archived_at: new Date().toISOString() }).in("id", parked);
    }

    let madeId: string | undefined;

    try {
        await page.goto(`/business/${state.businessId}/posters`);
        // Mockup 99 puts no form on the list: the empty state offers
        // the way to one, and making a poster has its own address.
        await expect(
            page.getByRole("link", { name: "Make a poster" }).first(),
            "the way to the first one is here",
        ).toBeVisible({
            timeout: 20_000,
        });

        const { data: made } = await admin
            .from("qr_codes")
            .insert({ business_id: state.businessId, label: "E2E Existing Code" })
            .select("id")
            .single();
        madeId = made!.id;

        // With one in hand the page is a list: no form, a way to the form.
        await page.reload();
        await expect(page.getByText("E2E Existing Code").first()).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.locator("#n-name")).toHaveCount(0);
        await expect(page.getByRole("link", { name: "Make a poster" }).first()).toBeVisible();

        // Making another leads the posters rather than trailing them.
        //
        // The grid is found by what is in it rather than by
        // Mockup 99 puts the way to another one in the heading, not
        // as a tile at the head of a grid.
        await page.getByRole("link", { name: "Make a poster" }).first().click();
        await page.waitForURL(`**/business/${state.businessId}/posters/new`);
        await expect(
            page.getByRole("heading", { name: "What's this poster for?" }),
        ).toBeVisible({ timeout: 20_000 });

        await pickTarget(page, "business");
        await page.locator("#n-name").fill("E2E Second Code");
        await page.getByRole("button", { name: "Save and print" }).click();

        // Saving lands on the third step with the sheet on it
        // (mockup 102), not back on the list.
        await page.waitForURL(
            new RegExp(`/business/${state.businessId}/posters/[0-9a-f-]+/print`),
            { timeout: 25_000 },
        );
        await expect(page.getByText(/Saved as .E2E Second Code./)).toBeVisible();

        await page.getByRole("link", { name: "Back to my posters" }).click();
        await expect(page.getByText("E2E Second Code").first()).toBeVisible({ timeout: 20_000 });
    } finally {
        await admin.from("qr_codes").delete().eq("business_id", state.businessId).eq("label", "E2E Second Code");
        if (madeId) await admin.from("qr_codes").delete().eq("id", madeId);
        if (parked.length) await admin.from("qr_codes").update({ archived_at: null }).in("id", parked);
    }
});

// The card by the till. An offer poster sells one deal; this one sells
// the reason to come back, and the scan lands on the card rather than
// the top of the business page.
test("a poster can be made for the stamp card", async ({ page, request }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, state.businessId);
    const { data: card } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: state.businessId,
            name: `E2E Poster card ${Date.now()}`,
            stamps_required: 9,
            reward: "A free coffee",
            terms: "One stamp per visit.",
            is_active: true,
        })
        .select("id")
        .single();

    let codeId: string | undefined;

    try {
        // Arriving with the card already named — which is what every
        // link to this form for a card does — opens on it, and on a
        // layout that draws it. Choosing "stamp_card" from the dropdown
        // always did the second part; the link skipped it and opened on
        // Classic, which draws no card at all.
        await page.goto(`/business/${state.businessId}/posters/new?for=stamp_card`);
        // The answer came with the link, so it opens on the look.
        await expect(page.locator("#n-name")).toBeVisible({ timeout: 20_000 });
        await expect(page.locator("input[name=posterLayout]")).toHaveValue("stamp_card");

        await page.locator("#n-name").fill("By the door");

        // The card's own words, offered as the poster's.
        await expect(page.locator("#n-eyebrow")).toHaveAttribute("placeholder", "Collect 9 stamps");
        await expect(page.locator("#n-headline")).toHaveAttribute("placeholder", "Get a free coffee");

        await page.getByRole("button", { name: "Save and print" }).click();
        // The new code's id rides back on the address so the page can
        // Saving lands on the third step with the sheet on it.
        await page.waitForURL(
            new RegExp(`/business/${state.businessId}/posters/[0-9a-f-]+/print`),
            { timeout: 25_000 },
        );

        const { data: made } = await admin
            .from("qr_codes")
            .select("id, code, offer_id, stamp_card_program_id")
            .eq("business_id", state.businessId)
            .eq("label", "By the door")
            .single();
        codeId = made!.id;

        expect(made!.stamp_card_program_id, "the code points at the card").toBe(card!.id);
        expect(made!.offer_id, "and at nothing else").toBeNull();
        // The list says what the poster opens, in the row's own words.
        await page.goto(`/business/${state.businessId}/posters`);
        await expect(page.getByText("Your stamp card").first()).toBeVisible({ timeout: 20_000 });

        // The printed sheet says what the card takes and what it gives.
        await page.goto(`/poster/${codeId}?size=a4`);
        await expect(page.getByText("Collect 9 stamps")).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole("heading", { name: "Get a free coffee" })).toBeVisible();
        await expect(page.getByText("One stamp per visit.")).toBeVisible();
        // A stamp card asks to be joined, not claimed.
        await expect(page.getByText(/Join free on Promotello and collect a stamp/)).toBeVisible();
        await expect(page.getByText(/Claim it free on Promotello/)).toHaveCount(0);

        // And a scan ends with the card, not a page describing it:
        // this request carries the owner's session, so it is joined and
        // handed straight to their cards.
        const scan = await request.get(`/q/${made!.code}`, { maxRedirects: 0 });
        expect(scan.status()).toBe(307);
        expect(scan.headers()["location"]).toContain(`/stamp-card/${card!.id}`);
    } finally {
        if (codeId) await admin.from("qr_codes").delete().eq("id", codeId);
        await admin.from("stamp_card_programs").delete().eq("id", card!.id);
    }
});

// A poster is printed once and stays in a window for months. Deleting the
// offer behind it used to leave a code advertising a deal that no longer
// exists, with nothing to say about it at either end.
// A downgrade pauses every offer over the Free limit. The poster for
// one is still in a window, and every scan of it used to say "That offer
// has ended" — of an offer that is approved, unexpired, and back the
// moment the business subscribes again. Being pulled back into review
// said the same. Only one of the three has actually ended.
test("a paused offer and one being checked do not claim to have ended", async ({ page, request }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const stamp = Date.now();

    const makeOffer = async (title: string, approval_status: string) => {
        const { data, error } = await admin
            .from("offers")
            .insert({
                business_id: state.businessId,
                created_by: state.businessUserId,
                slug: `e2e-scan-reason-${title}-${stamp}`,
                title: `E2E ${title} ${stamp}`,
                category: "Testing",
                discount: "5% off",
                description: "An offer for the scan-reason test.",
                availability: "Available now",
                // Well in the future: this is the point. "Ended" was said
                // of offers with years left on them.
                expires_at: "2030-12-31",
                terms: "For automated tests only.",
                approval_status,
                redemption_count: 0,
            })
            .select("id")
            .single();

        expect(error, `seeding the ${title} offer`).toBeNull();
        return data!.id as string;
    };

    const makeCode = async (offerId: string, label: string) => {
        const { data, error } = await admin
            .from("qr_codes")
            .insert({ business_id: state.businessId, label: `${label} ${stamp}`, offer_id: offerId })
            .select("code")
            .single();

        expect(error, `seeding the ${label} code`).toBeNull();
        return data!.code as string;
    };

    const pausedOffer = await makeOffer("paused", "pending");
    const checkingOffer = await makeOffer("checking", "pending");
    const pausedCode = await makeCode(pausedOffer, "E2E Paused Poster");
    const checkingCode = await makeCode(checkingOffer, "E2E Checking Poster");

    try {
        const paused = await admin
            .from("offers")
            .update({ plan_paused_at: new Date().toISOString() })
            .eq("id", pausedOffer);

        expect(paused.error, "pausing the offer").toBeNull();

        const pausedScan = await request.get(`/q/${pausedCode}`, { maxRedirects: 0 });
        expect(pausedScan.headers()["location"]).toContain("ended=paused");

        const checkingScan = await request.get(`/q/${checkingCode}`, { maxRedirects: 0 });
        expect(checkingScan.headers()["location"]).toContain("ended=checking");

        // And the words a customer actually reads.
        await page.goto(`/businesses/${state.businessId}?ended=paused`);
        await expect(
            page.getByRole("heading", { name: "That offer isn't running just now." }),
        ).toBeVisible({ timeout: 10_000 });

        await page.goto(`/businesses/${state.businessId}?ended=checking`);
        await expect(
            page.getByRole("heading", { name: "That offer isn't live yet." }),
        ).toBeVisible({ timeout: 10_000 });
    } finally {
        await admin.from("offers").delete().in("id", [pausedOffer, checkingOffer]);
    }
});

test("a poster for a deleted offer still lands somewhere, and both sides are told", async ({ page, request }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const title = `E2E Deleted Offer ${Date.now()}`;
    const { data: offer } = await admin
        .from("offers")
        .insert({
            business_id: state.businessId,
            created_by: state.businessUserId,
            slug: `e2e-deleted-qr-${Date.now()}`,
            title,
            category: "Testing",
            discount: "5% off",
            description: "An offer that is about to be deleted.",
            availability: "Available now",
            expires_at: "2030-12-31",
            terms: "For automated tests only.",
            approval_status: "pending",
            redemption_count: 0,
        })
        .select("id")
        .single();

    const { data: code } = await admin
        .from("qr_codes")
        .insert({ business_id: state.businessId, label: "E2E Ended Poster", offer_id: offer!.id })
        .select("id, code")
        .single();

    try {
        await admin.from("offers").delete().eq("id", offer!.id);

        // The delete takes offer_id with it, so the title is kept instead.
        const { data: after } = await admin
            .from("qr_codes")
            .select("offer_id, former_target")
            .eq("id", code!.id)
            .single();

        expect(after!.offer_id).toBeNull();
        expect(after!.former_target).toBe(title);

        // The scan still resolves, and carries the reason.
        const scan = await request.get(`/q/${code!.code}`, { maxRedirects: 0 });
        expect(scan.status()).toBe(307);

        const location = scan.headers()["location"];
        expect(location).toContain(`/businesses/${state.businessId}`);
        expect(location).toContain("ended=offer");

        // Someone standing in the shop is told why this isn't the page the
        // poster promised. The uuid address redirects to the slug, so this
        // also proves the reason survives that redirect.
        await page.goto(location);
        await expect(page.getByRole("heading", { name: "That offer has ended." })).toBeVisible({ timeout: 10_000 });
        await expect(page.getByRole("link", { name: /See what/ })).toBeVisible();

        // And the business is told, with the repair in reach.
        await page.goto(`/business/${state.businessId}/posters`);
        const card = page.locator("li").filter({ hasText: "E2E Ended Poster" });
        await expect(card.getByText(/You deleted this offer/)).toBeVisible({ timeout: 10_000 });

        // The repair is in reach, and the screen it opens is the one
        // that promises nothing has to be reprinted (mockup 103).
        await card.getByRole("link", { name: "Point it somewhere new" }).click();
        await expect(page.getByText("Nothing to reprint.")).toBeVisible({ timeout: 20_000 });
    } finally {
        await admin.from("qr_codes").delete().eq("id", code!.id);
        await admin.from("offers").delete().eq("id", offer!.id);
    }
});

// A poster is an arrangement and a palette, and both have to survive the
// trip to the printer: the business picks them on a form and then looks
// at a different page, rendered by a different component, days later.
test("a poster keeps the layout and the colours it was made with", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } },
    );
    const label = `E2E layout ${Date.now()}`;

    await openBuilder(page, businessId);
    await pickTarget(page, "offer");
    await page.locator("#n-name").fill(label);

    // Four arrangements, each its own real poster at thumbnail size.
    await expect(page.getByRole("button", { name: /Classic/ })).toBeVisible();
    await page.getByRole("button", { name: /^Bold/ }).click();

    // Their own two colours, from their own logo.
    // Mockup 101 keeps everything on the one page, so the two hexes
    // are fields under the swatches rather than a dialog over them.
    await page.getByRole("button", { name: "Your own colours" }).click();
    await page.getByLabel("Band colour, as a hex code").fill("#FFE14D");
    await page.getByLabel("Pill colour, as a hex code").fill("#2B2B2B");
    await page.getByRole("button", { name: "Save and print" }).click();
    await expect(page.getByRole("heading", { name: "Print it" })).toBeVisible({ timeout: 20_000 });

    const { data: made } = await client
        .from("qr_codes")
        .select("id, poster_layout, poster_colour, poster_header, poster_accent")
        .eq("business_id", businessId)
        .eq("label", label)
        .single();

    try {
        expect(made!.poster_layout).toBe("bold");
        expect(made!.poster_colour).toBe("custom");
        expect(made!.poster_header).toBe("#FFE14D");
        expect(made!.poster_accent).toBe("#2B2B2B");

        // The printed sheet is the one they chose, in their colour —
        // and the type on it is dark, because white would vanish on
        // that yellow.
        await page.goto(`/poster/${made!.id}`);
        const poster = page.locator("article").first();
        await expect(poster).toHaveCSS("background-color", "rgb(255, 225, 77)");
        // readableInk() picks what goes on that yellow, and since the
        // restyle that is the brand ink rather than the old navy. Read
        // from lib/brand.ts so the next palette change moves it too.
        await expect(poster).toHaveCSS("color", rgbOf(BRAND_INK));

        // Two to a sheet, to cut down the middle.
        await page.goto(`/poster/${made!.id}?size=a5x2`);
        await expect(page.locator("article")).toHaveCount(2);
    } finally {
        await client.from("qr_codes").delete().eq("id", made!.id);
    }
});

// A poster for a stamp card is an invitation to join it, so a scan
// ends with the card in somebody's phone rather than on a page
// describing it.
async function cardPoster() {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await client
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await client.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(client, businessId);
    const { data: program } = await client
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Scan ${Date.now()}`,
            stamps_required: 6,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const { data: code } = await client
        .from("qr_codes")
        .insert({
            business_id: businessId,
            label: `E2E scan ${Date.now()}`,
            stamp_card_program_id: program!.id,
        })
        .select("id, code")
        .single();

    return {
        client,
        program: program!,
        code: code!,
        async clearUp() {
            await client.from("qr_codes").delete().eq("id", code!.id);
            await client.from("stamp_card_programs").delete().eq("id", program!.id);
        },
    };
}

// The same poster, after the business drops to Free. The card is shut to
// newcomers, and asking for an email address before saying so is the
// wrong way round: somebody at a till scanned, was asked to make an
// account, made one, and the reward was being told no.
test("scanning a closed card signed out explains it without asking for an account", async ({ page }) => {
    test.setTimeout(120_000);
    const { client, program, code, clearUp } = await cardPoster();
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    // Whatever the test business is paying, it is not paying now.
    const { data: subscriptions } = await client
        .from("subscriptions")
        .select("id, status")
        .eq("business_id", businessId);

    const paying = (subscriptions ?? []).filter((row) =>
        ["trialing", "active", "past_due"].includes(row.status),
    );

    for (const row of paying) {
        await client.from("subscriptions").update({ status: "canceled" }).eq("id", row.id);
    }

    try {
        const { data: stillPro } = await client.rpc("business_has_pro", {
            requested_business_id: businessId,
        });

        expect(stillPro, "the business must be on Free or this proves nothing").toBe(false);

        await page.context().clearCookies();
        await page.goto(`/q/${code.code}`);

        // The shop page, at the card — not the sign-up form. That page
        // is /@handle now, and /businesses/<slug> redirects to it.
        await page.waitForURL(/\/@[^?]+\?ref=qr/, { timeout: 20_000 });
        expect(page.url()).not.toContain("/signup");
        expect(page.url()).toContain(`#stamp-card-${program.id}`);

        await expect(page.getByText("Not taking new members.")).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText("keep every stamp they have")).toBeVisible();
    } finally {
        for (const row of paying) {
            await client.from("subscriptions").update({ status: row.status }).eq("id", row.id);
        }

        await clearUp();
    }
});

test("scanning a card poster signed out: sign up, and the card is waiting", async ({ page }) => {
    test.setTimeout(120_000);
    const { client, program, code, clearUp } = await cardPoster();

    const email = `e2e_scan_${Date.now()}@test.internal`;
    const { data: created } = await client.auth.admin.createUser({ email, email_confirm: true });

    try {
        await page.context().clearCookies();
        await page.goto(`/q/${code.code}`);

        // The sign-up page takes a new address and an old one alike, and
        // carries what was scanned with it.
        await page.waitForURL(/\/signup\?/, { timeout: 20_000 });
        expect(decodeURIComponent(page.url())).toContain(`?join=1`);

        await page.route(/\/auth\/v1\/otp/, (route) =>
            route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
        );
        await page.locator("#signup-name").fill("E2E Tester");
        await page.locator("#signup-email").fill(email);
        await page.getByRole("button", { name: "Email me a code" }).click();
        await page.locator("#signup-code").waitFor({ timeout: 15_000 });
        await page.locator("#signup-code").fill(await codeFor(email));
        await page.getByRole("button", { name: "Sign in" }).click();

        // Straight to the card, already theirs.
        // The card on its own page, in the first screenful.
        await page.waitForURL(/\/stamp-card\/[0-9a-f-]+/, { timeout: 25_000 });
        // The card leads with the reward now (mockup 132).
        await expect(page.getByText("A free coffee").first()).toBeVisible();

        const { data: card } = await client
            .from("stamp_cards")
            .select("id")
            .eq("program_id", program.id)
            .eq("user_id", created!.user!.id)
            .maybeSingle();
        expect(card, "the card is theirs").not.toBeNull();
    } finally {
        await clearUp();
        await client.auth.admin.deleteUser(created!.user!.id);
    }
});

test("scanning it signed in: no form, just the card", async ({ browser }) => {
    test.setTimeout(120_000);
    const { customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const { client, program, code, clearUp } = await cardPoster();

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await page.goto(`/q/${code.code}`);
        await page.waitForURL(/\/stamp-card\/[0-9a-f-]+/, { timeout: 25_000 });

        const { data: card } = await client
            .from("stamp_cards")
            .select("id")
            .eq("program_id", program.id)
            .eq("user_id", customerUserId)
            .maybeSingle();
        expect(card, "the card is theirs").not.toBeNull();
    } finally {
        await clearUp();
    }
});

// Saving a poster as a PDF names the file after the page. One title for
// every poster meant a business printing its second one was asked
// whether to overwrite its first.
test("every poster and every code file has its own name", async ({ page, request }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    const made: string[] = [];

    for (const label of [`E2E window ${Date.now()}`, `E2E till ${Date.now()}`]) {
        const { data } = await client
            .from("qr_codes")
            .insert({ business_id: businessId, label })
            .select("id")
            .single();
        made.push(data!.id);
    }

    try {
        const titles: string[] = [];

        for (const id of made) {
            for (const size of ["a4", "a5"]) {
                await page.goto(`/poster/${id}?size=${size}`);
                await expect(page.locator("article").first()).toBeVisible({ timeout: 20_000 });
                titles.push(await page.title());
            }
        }

        // The business, the spot and the paper, and no " | Promotello":
        // the browser builds a filename out of this.
        // The business, the spot, the paper and the code: two spots
        // called the same thing still save under their own names.
        expect(titles[0]).toMatch(/^E2E Test Business - QR poster - E2E window \d+ \(A4\) - [a-z0-9]+$/);
        expect(new Set(titles).size, JSON.stringify(titles)).toBe(titles.length);

        // And the code on its own, where two spots can share a name.
        const files = await Promise.all(
            made.map(async (id) => {
                const response = await request.get(`/business/${businessId}/posters/${id}/image`);
                return response.headers()["content-disposition"] ?? "";
            }),
        );

        expect(files[0]).toMatch(/filename="promotello-qr-e2e-window-\d+-[a-z0-9]+\.png"/);
        expect(new Set(files).size, JSON.stringify(files)).toBe(files.length);
    } finally {
        for (const id of made) await client.from("qr_codes").delete().eq("id", id);
    }
});

// The headline is balanced, and so is the line under it: a description
// that leaves one word alone on its last line is the commonest way a
// poster looks unfinished.
test("the poster's description is balanced across its lines", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await openBuilder(page, businessId);

    // The select holds offers only now, so every row in it is one.
    const target = page.locator("#n-offer");
    await expect(target).toBeVisible({ timeout: 20_000 });

    const offer = await target.locator("option").evaluateAll((options) => {
        const match = options.find(
            (option) => !(option as HTMLOptionElement).disabled,
        ) as HTMLOptionElement | undefined;
        return match?.value ?? null;
    });
    expect(offer, "the test business has an approved offer to point at").not.toBeNull();
    await pickTarget(page, "offer", offer!);

    await page.locator("#n-detail").fill(
        "Every cocktail on the list, Monday to Thursday from five until close, for anyone who scans",
    );

    const poster = page.locator("article").filter({ hasText: "Point your phone camera here" }).last();
    await expect(poster.getByText(/Every cocktail on the list/)).toHaveCSS("text-wrap-style", "balance");
});

// A poster that opens a stamp card can draw the card. "Get a free
// coffee" on a window says nothing about how: a row of stamps does.
test("a stamp card code is offered layouts that draw the card", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await client
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await client.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(client, businessId);
    const { data: program } = await client
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Poster card ${Date.now()}`,
            stamps_required: 9,
            reward: "A free coffee",
            terms: "One stamp per visit.",
            card_colour: "custom",
            card_header: "#0B5FFF",
            card_accent: "#FFD400",
            stamp_icon: "coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        await openBuilder(page, businessId);

        // An offer poster is not offered the card layouts: they would
        // draw a card the poster is not pointing at.
        await pickTarget(page, "business");
        await expect(page.getByRole("button", { name: "Card", exact: true })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Strip", exact: true })).toHaveCount(0);

        await page.getByRole("button", { name: /What it's for/ }).click();
        await pickTarget(page, "stamp_card");

        // The two that can draw a card, and the card one is chosen.
        await expect(page.getByRole("button", { name: "Card", exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Strip", exact: true })).toBeVisible();

        // The sheet draws the card, in the card's own colours rather
        // than the poster's.
        const preview = page.locator("article").first();
        await expect(preview).toContainText("Scan to get your own");

        // A card on a wall invites a scan; the one in somebody's phone
        // is the one shown to staff, and carries their code.
        await expect(preview).not.toContainText("Show it when you pay");
        await expect(preview).not.toContainText("4F8A2C91D0");

    } finally {
        await client.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});


// M5. Step 2 previewed "COLLECT 4 STAMPS / Get a free coffee" with the
// card drawn on it; the sheet that printed said "See what's on at
// <place>" with offer wording and no card at all. The print page
// passed card={null} and never handed the poster the headline that
// suggestedWords() had already worked out.
test("a stamp card poster prints the card's own words", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    // Its own card, so the test always runs. Skipping when the account
    // happened to have none is how this one passed without checking
    // anything the first time.
    const { data: existing } = await admin
        .from("stamp_card_programs")
        .select("id, stamps_required, reward")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null)
        .maybeSingle();

    const { data: made } = existing
        ? { data: null }
        : await admin
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                name: `E2E poster card ${Date.now()}`,
                stamps_required: 4,
                reward: "A free coffee",
                is_active: true,
            })
            .select("id, stamps_required, reward")
            .single();

    const card = existing ?? made;

    if (!card) throw new Error("could not seed a card to point a poster at");

    const { data: code, error } = await admin
        .from("qr_codes")
        .insert({
            business_id: businessId,
            label: `E2E card poster ${Date.now()}`,
            stamp_card_program_id: card!.id,
            poster_layout: "stamp_card",
        })
        .select("id")
        .single();

    if (error) throw new Error(`poster: ${error.message}`);

    try {
        await page.goto(`/business/${businessId}/posters/${code!.id}/print`);

        const reward = card!.reward.charAt(0).toLowerCase() + card!.reward.slice(1);

        // What step 2 previewed.
        await expect(page.getByText(`Collect ${card!.stamps_required} stamps`).first()).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByText(`Get ${reward}`).first()).toBeVisible();

        // And not the business page's wording, which is what it printed.
        await expect(page.getByText(/See what's on at/)).toHaveCount(0);
        await expect(page.getByText(/Claim it free on Promotello/)).toHaveCount(0);

        // The footer asks them to start collecting, not to claim.
        await expect(page.getByText(/Scan to start collecting/).first()).toBeVisible();
    } finally {
        await admin.from("qr_codes").delete().eq("id", code!.id);
        // Only the card this test made, never one the account had.
        if (made) await admin.from("stamp_card_programs").delete().eq("id", made.id);
    }
});
