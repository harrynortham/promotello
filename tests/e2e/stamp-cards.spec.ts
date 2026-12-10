import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";
import { enterSignInCode } from "../sign-in";
import { closeOpenCards } from "../stamp-card-helpers";

// A signed-in customer joining the card on offer, from the shop's page.
//
// The shop page is the handle page now (app/bio), and the card on it is
// the way in: components/shop-blocks.tsx draws the card and links the
// whole block at /join/<id>, where one press finishes it. There is no
// "Join the stamp card" button on a listing any more, because there is
// no listing.
async function joinFromShopPage(page: Page, address: string) {
    await page.goto(`/businesses/${address}`);
    await page.getByRole("link", { name: "Start my card" }).click();
    // onward() tags the link with where it came from, so the address
    // carries a ?ref= and is not matched to the end.
    await page.waitForURL(/\/join\/[0-9a-f-]+/, { timeout: 20_000 });
    await page.getByRole("button", { name: "Get my card" }).click();
    await page.waitForURL(/\/stamp-card\/[0-9a-f-]+/, { timeout: 20_000 });
}

test("business sets up a stamp card, customer joins, staff stamp it", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    // Named per run: one business can't have two live cards with the
    // same name, so a fixed name passes once and fails ever after.
    const cardName = `E2E Coffee card ${Date.now()}`;

    const business = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    // Owner starts a programme (the test business is on Pro).
    await business.goto(`/business/${businessId}/stamp-card/new`, { waitUntil: "networkidle" });
    // A card is named now that a business can run more than one.
    await business.locator("#card-name:visible").fill(cardName);
    await business.getByRole("button", { name: "5", exact: true }).click();
    await business.locator("#card-reward:visible").fill("A free coffee");
    await business.getByRole("button", { name: "Next: the look" }).click();
    await business.getByRole("button", { name: "Next: check it" }).click();
    await business.getByRole("button", { name: "Start handing it out" }).click();
    await business.waitForURL(`**/business/${businessId}/stamp-card?saved=1`, {
        timeout: 20_000,
    });

    // Customer joins from the shop page and gets a card with a code.
    //
    // The shop page is the handle page now (app/bio), and its stamp
    // card block is itself the way in -- components/place-stamp-card-box.tsx
    // draws the card and links the whole thing at /join/<id>, rather
    // than sitting a "Join the stamp card" button beside it. What the
    // card is worth is its headline; how far along you are is only
    // shown to somebody who holds one.
    await customer.goto(`/businesses/${businessId}`);
    await expect(
        customer.getByText("A free coffee", { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    await customer.getByRole("link", { name: "Start my card" }).click();
    // onward() tags the link with where it came from, so the address
    // carries a ?ref= and is not matched to the end.
    await customer.waitForURL(/\/join\/[0-9a-f-]+/, { timeout: 10_000 });
    await customer.getByRole("button", { name: "Get my card" }).click();

    // Joining lands on that card's own page, with the code on it.
    await customer.waitForURL(/\/stamp-card\/[0-9a-f-]+/, { timeout: 10_000 });

    const code = (await customer.locator('[data-slot="card-code"]').first().textContent())?.trim() ?? "";
    expect(code).toMatch(/^[A-Z0-9]{10}$/);

    // Staff scan the card (its QR opens /stamp/<code>) and add a stamp.
    await business.goto(`/stamp/${code}`);
    await business.getByRole("button", { name: "Add a stamp" }).click();
    await expect(business.getByText("Stamp added")).toBeVisible({ timeout: 10_000 });
    await expect(business.getByRole("img", { name: "1 of 5 stamps" })).toBeVisible();

    // A second scan straight away is treated as a double scan.
    await business.getByRole("button", { name: "Add a stamp" }).click();
    await expect(business.getByText(/stamped in the last 10 minutes/)).toBeVisible({ timeout: 10_000 });

    // The customer sees their progress.
    await customer.reload();
    await expect(customer.getByRole("img", { name: "1 of 5 stamps" })).toBeVisible();

    await admin.from("stamp_card_programs").delete().eq("business_id", businessId).eq("name", cardName);
});

test("a Free business can build a stamp card, but publishing it needs Pro", async ({ browser }) => {
    const { freeBusinessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    // The builder is three steps on its own route now (mockups 96 to
    // 98), and the plan gating moved with it: the card is the thing
    // being sold, so designing one is open to everyone and a Free
    // business can see what it looks like.
    await page.goto(`/business/${freeBusinessId}/stamp-card/new`);

    // The card is the thing being sold, so the editor is open to everyone:
    // a Free business can design one and see what it looks like.
    // Step one of three is "The deal" (mockup 96).
    await expect(page.getByRole("heading", { name: "The deal", exact: true })).toBeVisible();
    await expect(page.locator("#card-name:visible")).toBeVisible();
    await expect(page.locator("#card-reward:visible")).toBeVisible();

    // Putting it in front of customers is what Pro buys.
    // Putting it in front of customers is what Pro buys, said as a
    // plan message over the first step -- so a Free business knows
    // before it fills anything in, and can still design the card.
    await expect(page.getByText(/included in Pro/i)).toBeVisible();
    await expect(
        page.getByRole("link", { name: /(Start free trial|Go Pro) to hand it out/ }),
    ).toBeVisible();
});

test("a visitor who isn't signed in is offered the two doors, not a form", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    // Its own card, so this doesn't stand on one another test left behind.
    const { data: open } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: seeded } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Visitor card ${Date.now()}`,
            stamps_required: 7,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    try {
        // The shop's page is its handle now, and the card on it is one
        // tap: /join/<id> is where the card is full size and the way in
        // lives (app/join/[programId]/page.tsx).
        await page.goto(`/businesses/${businessId}`);
        await expect(page).toHaveURL(/\/@[a-z0-9-]+$/);

        // Nothing to type on the page itself.
        await expect(page.locator("input[name=name], input[name=email]")).toHaveCount(0);
        await page.getByRole("link", { name: "Start my card" }).click();
        await page.waitForURL(new RegExp(`/join/${seeded!.id}`));

        // And nothing to type here either, until they have said yes.
        await expect(page.locator("input[name=name], input[name=email]")).toHaveCount(0);
        await page.getByRole("button", { name: "Get my card" }).click();

        // Then the two doors: a name and an email, no account needed,
        // or a login for anybody who already has one.
        await expect(page.locator("input[name=name]")).toBeVisible();
        await expect(page.locator("input[name=email]")).toBeVisible();

        const login = page.getByRole("link", { name: "Log in" });
        expect(
            decodeURIComponent((await login.getAttribute("href")) ?? ""),
            "carries ?join=1, so signing in finishes the join",
        ).toMatch(/next=\/businesses\/[a-z0-9-]+\?join=1$/);
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", seeded!.id);
    }
});

test("a scanned card lands on its own page, all of it on a phone", async ({ browser }) => {
    test.setTimeout(120_000);
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await client
        .from("stamp_card_programs").select("id")
        .eq("business_id", businessId).eq("is_active", true).is("closed_at", null);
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
            name: `E2E Card page ${Date.now()}`,
            stamps_required: 8,
            reward: "a free coffee",
            terms: "One stamp per visit.",
            card_colour: "sky",
            stamp_icon: "coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const { data: code } = await client
        .from("qr_codes")
        .insert({ business_id: businessId, label: `E2E card page ${Date.now()}`, stamp_card_program_id: program!.id })
        .select("code")
        .single();

    try {
        // A phone somebody is holding at a counter. It was 375 x 667,
        // an iPhone SE, and the card no longer fits one: five stamps to
        // a row (mockups 132 and 133, redrawn) puts a card of eight on
        // two rows of 57px where it used to be one row of eight small
        // ones, which is 56px taller than an SE has room for. The
        // drawing is the spec, so the card keeps its size and this is
        // a 390 x 844 phone -- the shortest one the whole card fits.
        const page = await (
            await browser.newContext({ storageState: CUSTOMER_AUTH, viewport: { width: 390, height: 844 } })
        ).newPage();

        await page.goto(`/q/${code!.code}`);
        await page.waitForURL(/\/stamp-card\//, { timeout: 25_000 });

        const card = page.locator("article").first();
        await expect(card).toBeVisible({ timeout: 20_000 });

        // What has to be on screen without scrolling is the code and
        // the QR over it: that is what somebody at a counter is
        // holding the phone out to show. The whole card no longer
        // fits a phone and is not meant to -- 224 draws it 904px tall
        // on an 844px screen, with the dates and the buttons below
        // the fold.
        const box = await card.boundingBox();

        // The back link above it, and nothing else: 224 puts the
        // card's top at 136 on this phone, and so does this page.
        expect(box!.y, "the header and the back link above it, and nothing else").toBeLessThan(140);

        const shown = await page.locator('[data-slot="card-code"]').boundingBox();
        expect(shown!.y + shown!.height, "the code is on screen").toBeLessThan(844);

        // Nothing else on the page to read past.
        await expect(page.getByText("Get a birthday treat")).toHaveCount(0);

        // The way back to the rest of them, which 224 moved to the
        // top and writes out in full -- a card is opened from a
        // poster as often as from the list.
        await expect(page.getByRole("link", { name: "Your stamp cards" })).toHaveAttribute(
            "href",
            "/dashboard/stamp-cards",
        );
    } finally {
        await client.from("qr_codes").delete().eq("code", code!.code);
        await client.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

test("both lists on the stamp card page turn a page at a time", async ({ browser }) => {
    test.setTimeout(180_000);
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await client
        .from("stamp_card_programs").select("id")
        .eq("business_id", businessId).eq("is_active", true).is("closed_at", null);
    for (const row of open ?? []) {
        await client.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    const stamp = Date.now();
    const made: string[] = [];

    // Seven closed cards and one on offer, so both lists have pages.
    for (let index = 0; index < 7; index += 1) {
        // One open card per business, and every spec shares one.
        // See tests/stamp-card-helpers.ts.
        await closeOpenCards(client, businessId);
        const { data } = await client
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                name: `E2E Old card ${stamp}-${index}`,
                stamps_required: 6,
                reward: "a free coffee",
                is_active: true,
                closed_at: new Date().toISOString(),
            })
            .select("id")
            .single();
        made.push(data!.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(client, businessId);
    const { data: live } = await client
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Live card ${stamp}`,
            stamps_required: 6,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();
    made.push(live!.id);

    // Twelve cards issued, so the issued list has two pages.
    const holders = Array.from({ length: 12 }, (_, index) => ({
        program_id: live!.id,
        guest_token: crypto.randomUUID(),
        guest_name: `E2E holder ${index}`,
        guest_email: `e2e_holder_${stamp}_${index}@test.internal`,
    }));
    const { error: seeded } = await client.from("stamp_cards").insert(holders);
    expect(seeded, "the holders were seeded").toBeNull();

    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        await page.goto(`/business/${businessId}/stamp-card`);

        const issued = page.locator("#issued");
        await expect(issued).toBeVisible({ timeout: 20_000 });

        // Ten to a page, and the date says what happened: a card was
        // issued to somebody, which is the business's side of joining.
        await expect(issued.getByRole("listitem")).toHaveCount(10);
        await expect(issued.getByText("Page 1 of 2")).toBeVisible();
        await expect(issued.getByText(/^Joined \d+ \w+$/).first()).toBeVisible();

        // The cards themselves are not paged any more. Mockup 94 draws
        // them in three sections, and ten active cards is the ceiling
        // the database enforces, so the list cannot run long enough to
        // need turning. The cards customers are carrying still can.
        await issued.getByRole("link", { name: "Next" }).click();
        await page.waitForURL(/issued=2/, { timeout: 15_000 });
        await expect(page.locator("#issued").getByRole("listitem")).toHaveCount(2);
        await expect(page.locator("#issued").getByText("Page 2 of 2")).toBeVisible();
    } finally {
        for (const id of made) await client.from("stamp_card_programs").delete().eq("id", id);
    }
});

// Staff stamping a card should be looking at the card the customer is
// holding out, not a drawing of one in the default colours.
test("the stamping page shows the card itself, and the dashboard links to it", async ({ browser }) => {
    test.setTimeout(120_000);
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
            name: `E2E Staff view ${Date.now()}`,
            stamps_required: 8,
            reward: "a free coffee",
            terms: "One stamp per visit.",
            card_colour: "custom",
            card_header: "#0B5FFF",
            card_accent: "#FFD400",
            stamp_icon: "coffee",
            is_active: true,
        })
        .select("id")
        .single();

    // A customer holding one.
    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await joinFromShopPage(customer, businessId);
    const code = (await customer.locator('[data-slot="card-code"]').first().textContent())?.trim() ?? "";

    const staff = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        // The dashboard lists it, with a way to open it.
        await staff.goto(`/business/${businessId}/stamp-card`);
        const row = staff.getByRole("listitem").filter({ hasText: code });
        await expect(row).toBeVisible({ timeout: 20_000 });
        // "Show card" is a link in mockup 152, not a button.
        await row.getByRole("link", { name: "Show card" }).click();

        await staff.waitForURL(`**/stamp/${code}`, { timeout: 20_000 });

        // The card as the customer carries it: their colours, their
        // stamp, their code — and the button to stamp it.
        const card = staff.locator("article").first();
        await expect(card).toContainText("A free coffee");
        await expect(card).toContainText(code);
        await expect(card.locator('[data-slot="card-band"]')).toHaveCSS("background-color", "rgb(11, 95, 255)");
        await expect(staff.getByRole("button", { name: "Add a stamp" })).toBeVisible();

        // The business's own chrome, not the customer's. The way across
        // to the customer side is one link in the account menu now
        // (components/site/user-menu.tsx), not a button in the footer.
        await staff.getByRole("banner").getByRole("button", { name: /^Open account menu/ }).click();
        await expect(staff.getByRole("menuitem", { name: "My stamp cards and offers" })).toBeVisible();
        await expect(staff.getByRole("menuitem", { name: "Business dashboard" })).toBeVisible();
    } finally {
        await client.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// All three ways of asking end in the same place, and asking for a card
// somebody already holds is not a failure — a page left open in another
// tab, or a poster scanned on the way past every week.
test("asking twice for the same card is not an error", async ({ browser }) => {
    test.setTimeout(120_000);
    const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Twice ${Date.now()}`,
            stamps_required: 5,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await joinFromShopPage(page, businessId);

        // The same press again, from a page that hasn't caught up: back
        // to /join/<id>, which still has the button on it.
        await page.goBack();
        await page.getByRole("button", { name: "Get my card" }).click();
        await page.waitForURL(/\/stamp-card\/[0-9a-f-]+/, { timeout: 20_000 });
        await expect(page.getByText(/isn't available right now/)).toHaveCount(0);

        const { count } = await admin
            .from("stamp_cards")
            .select("id", { count: "exact", head: true })
            .eq("program_id", program!.id)
            .eq("user_id", customerUserId);
        expect(count, "one card, not two").toBe(1);
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// Logging in to get a card is one thing asked for, not two: the card is
// theirs by the time they land on it.
test("logging in from the join page joins the card and lands on it", async ({ page }) => {
    test.setTimeout(120_000);
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Join on sign-in ${Date.now()}`,
            stamps_required: 6,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const email = `e2e_join_${Date.now()}@test.internal`;
    const { data: created, error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: "Jo Joiner" },
    });
    expect(error).toBeNull();

    try {
        // The way in is /join/<id> now, and the login door is inside
        // the form the "Get my card" press opens.
        await page.goto(`/businesses/${businessId}`);
        await page.getByRole("link", { name: "Start my card" }).click();
        await page.waitForURL(/\/join\/[0-9a-f-]+/, { timeout: 20_000 });
        await page.getByRole("button", { name: "Get my card" }).click();
        await page.locator("form").getByRole("link", { name: "Log in" }).click();

        await page.waitForURL(/\/login\?next=/, { timeout: 20_000 });
        await enterSignInCode(page, email);

        // Straight to the card, already theirs.
        await page.waitForURL(/\/stamp-card\/[0-9a-f-]+$/, { timeout: 25_000 });
        await expect(page.getByRole("heading", { name: "A free coffee" })).toBeVisible();

        const { data: card } = await admin
            .from("stamp_cards")
            .select("id")
            .eq("program_id", program!.id)
            .eq("user_id", created.user!.id)
            .maybeSingle();
        expect(card, "the card was made for them").not.toBeNull();
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
        await admin.auth.admin.deleteUser(created.user!.id);
    }
});

// One card each, for now. The table and the screens can carry more, so
// this is a decision waiting to be taken rather than a wall.
test("a business runs one stamp card, and stamps from the same page", async ({ browser }) => {
    test.setTimeout(120_000);

    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: seeded } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E One card ${Date.now()}`,
            stamps_required: 7,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id, name")
        .single();

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/business/${businessId}/stamp-card`);

    // Where another card used to be offered, staff stamp one. The panel
    // is the first thing under the page's own heading now: "Your
    // stamp cards" above a single card said nothing twice.
    await expect(page.getByRole("heading", { name: "Stamp card", exact: true })).toBeVisible({
        timeout: 20_000,
    });
    await expect(page.getByRole("link", { name: "Go to Home" })).toBeVisible();

    // The camera, for staff already holding a phone. Whether it opens
    // depends on the device, so what is checked here is that asking for
    // it says something either way rather than failing silently.
    // The scanner is on Home now (mockups 128 to 130), where somebody
    // with a customer in front of them already is.
    await page.goto(`/business/${businessId}?scan=1`);
    await page.getByRole("button", { name: "Scan a code" }).click();
    const scanner = page.getByRole("dialog");
    await expect(scanner.getByText("Point at the code on their phone.")).toBeVisible();

        // Either the viewfinder or the reason there isn't one — what is
        // not allowed is a dialog that opens on nothing.
        const viewfinder = await scanner.locator("video").count();
        const refused = await scanner.getByText(/camera/i).count();
        expect(viewfinder + refused).toBeGreaterThan(0);

        await page.keyboard.press("Escape");
    await page.goto(`/business/${businessId}/stamp-card`);
    await expect(page.getByText("Add another card")).toHaveCount(0);

        // The page that makes a card is where the deal is changed, and
        // it says what that costs the people already collecting.
        await page.goto(`/business/${businessId}/stamp-card/new`);
        await expect(page.getByRole("heading", { name: "The deal" })).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByText(`${seeded!.name} stops being handed out`)).toBeVisible();

        // The card itself is changed on its own page.
        await page.goto(`/business/${businessId}/stamp-card/${seeded!.id}/edit`);
        await expect(page.getByRole("heading", { name: seeded!.name, level: 1 })).toBeVisible({
            timeout: 20_000,
        });
        // Pause is gone: a card is either handed out or it isn't, and
        // either way the people holding one keep collecting.
        await expect(page.getByRole("button", { name: "Stop handing this out" })).toBeVisible();
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", seeded!.id);
    }
});

// The whole promise, end to end: a card is joined and stamped, the deal
// changes, and the people holding the old card are left exactly where
// they were.
test("changing the deal leaves the old card's holders alone", async ({ browser }) => {
    test.setTimeout(180_000);

    const { businessId, businessSlug } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const run = Date.now();
    const firstName = `E2E Old deal ${run}`;
    const secondName = `E2E New deal ${run}`;
    const made: string[] = [];

    try {
        // A card on offer, with somebody collecting it.
        // One open card per business, and every spec shares one.
        // See tests/stamp-card-helpers.ts.
        await closeOpenCards(admin, businessId);
        const { data: first } = await admin
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                name: firstName,
                stamps_required: 5,
                reward: "A free coffee",
                is_active: true,
            })
            .select("id")
            .single();
        made.push(first!.id);

        const business = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

        await joinFromShopPage(customer, businessSlug);

        const code = (await customer.locator('[data-slot="card-code"]').first().textContent())?.trim() ?? "";
        expect(code).toMatch(/^[A-Z0-9]{10}$/);

        await business.goto(`/stamp/${code}`);
        await business.getByRole("button", { name: "Add a stamp" }).click();
        await expect(business.getByText("Stamp added")).toBeVisible({ timeout: 15_000 });

        // The business changes the deal.
        await business.goto(`/business/${businessId}/stamp-card/new`);
        await expect(business.getByText(`${firstName} stops being handed out`)).toBeVisible({
            timeout: 20_000,
        });
        await expect(business.getByText(/1 customer is collecting 5 stamps/)).toBeVisible();

        // Mockups 96 to 98: the deal, the look, the check, and then
        // mockup 95 asks about the card this one would stop.
        await business.locator("#card-name:visible").fill(secondName);
        await business.getByRole("button", { name: "8", exact: true }).click();
        await business.locator("#card-reward:visible").fill("A free lunch");
        await business.getByRole("button", { name: "Next: the look" }).click();
        await business.getByRole("button", { name: "Next: check it" }).click();
        await business.getByRole("button", { name: "Start handing it out" }).click();
        await business.getByRole("button", { name: "Swap them" }).click();
        await business.waitForURL(`**/business/${businessId}/stamp-card?saved=1`, { timeout: 25_000 });

        const { data: cards } = await admin
            .from("stamp_card_programs")
            .select("id, name, closed_at, is_active")
            .eq("business_id", businessId)
            .in("name", [firstName, secondName]);

        const old = cards!.find((card) => card.name === firstName)!;
        const fresh = cards!.find((card) => card.name === secondName)!;
        made.push(fresh.id);

        expect(old.closed_at, "the old card stopped being handed out").not.toBeNull();
        expect(old.is_active, "and still works for the people holding it").toBe(true);
        expect(fresh.closed_at, "the new card is the one on offer").toBeNull();

        // The dashboard says which is which.
        await expect(business.getByText("Still being finished")).toBeVisible({ timeout: 20_000 });
        // In the list of closed cards. The name is also on each card
        // somebody holds, under "Stamp cards issued", now that a
        // business can be seeing more than one out at a time.
        await expect(
            business.locator("li").filter({ hasText: firstName }).first(),
        ).toBeVisible();
        await expect(business.getByText("On offer").first()).toBeVisible();

        // The old holder is stamped exactly as before.
        await business.goto(`/stamp/${code}`);
        await admin
            .from("stamp_cards")
            .update({ last_stamped_at: new Date(Date.now() - 20 * 60_000).toISOString() })
            .eq("card_code", code);
        await business.reload();
        await business.getByRole("button", { name: "Add a stamp" }).click();
        await expect(business.getByText("Stamp added")).toBeVisible({ timeout: 15_000 });
        await expect(business.getByRole("img", { name: "2 of 5 stamps" })).toBeVisible();

        // A customer arriving now is offered the new deal, and only it.
        // The place page says what the card is worth in its own
        // headline (components/place-stamp-card-box.tsx). What is left
        // is only shown to somebody holding one, so a visitor who is
        // not signed in sees the terms and the way in, not a count.
        const visitor = await (await browser.newContext()).newPage();
        await visitor.goto(`/businesses/${businessSlug}`);
        await expect(visitor.getByText("A free lunch", { exact: true })).toBeVisible({
            timeout: 20_000,
        });
        await expect(visitor.getByText("A free coffee", { exact: true })).toHaveCount(0);

        // And the old card's terms can't be rewritten under its holder.
        const owner = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } },
        );
        const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        await owner.auth.signInWithPassword({ email: state.businessEmail, password: state.testPassword });

        const rewritten = await owner
            .from("stamp_card_programs")
            .update({ stamps_required: 20 })
            .eq("id", old.id);
        expect(rewritten.error?.code, "the deal is frozen in the database").toBe("P0006");

        // Its name is not the promise, so that still moves.
        const renamed = await owner
            .from("stamp_card_programs")
            .update({ name: `${firstName} (old)` })
            .eq("id", old.id);
        expect(renamed.error, "the name is not the promise").toBeNull();
    } finally {
        for (const id of made) await admin.from("stamp_card_programs").delete().eq("id", id);
    }
});

// Editing a card draws it beside the fields, because a colour and a
// stamp are choices nobody can make from their names alone.
test("the card on the edit page follows what is typed", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    // One card per business takes joiners, so make room for this one.
    const { data: onOffer } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of onOffer ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Live preview ${Date.now()}`,
            stamps_required: 9,
            reward: "A free coffee",
            card_colour: "sky",
            stamp_icon: "coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        await page.goto(`/business/${businessId}/stamp-card/${program!.id}/edit`);

        const preview = page.locator("aside").filter({ hasText: "The card customers carry" });
        await expect(preview).toContainText("A free coffee", { timeout: 20_000 });

        await page.locator("#reward").fill("A free pastry");
        // The reward is the card's heading now, and the count is on
        // the stamps, so the preview follows the form in two places.
        await expect(preview).toContainText("A free pastry");
        await expect(preview.getByRole("img", { name: /of 9 stamps/ })).toBeVisible();

        await page.locator("#stamps-required").selectOption("5");
        await expect(preview).toContainText("A free pastry");
        await expect(preview.getByRole("img", { name: "3 of 5 stamps" })).toBeVisible();

        // Five to a row, filling it, wrapping to the next -- mockups
        // 132 and 133 as redrawn on 2 December 2026. It was eight,
        // balanced over however many rows that took.
        await page.locator("#stamps-required").selectOption("12");
        const stampRow = preview.getByRole("img", { name: /of 12 stamps/ });
        await expect(stampRow).toHaveCSS("grid-template-columns", /(\S+ ){4}\S+$/);

        // Nothing is saved until it is saved.
        const { data: unchanged } = await admin
            .from("stamp_card_programs")
            .select("reward, stamps_required")
            .eq("id", program!.id)
            .single();
        expect(unchanged).toEqual({ reward: "A free coffee", stamps_required: 9 });
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// A closed card keeps hold of its name. Two cards called "Coffee card",
// one still being collected and one on offer, can only be told apart by
// where they sit on the page.
test("a name a closed card is still using is refused", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    const taken = `E2E Retired card ${Date.now()}`;
    const made: string[] = [];

    const { data: onOffer } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of onOffer ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One closed card holding the name, and one on offer to rename.
    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: retired } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: taken,
            stamps_required: 6,
            reward: "A free tea",
            is_active: true,
            closed_at: new Date().toISOString(),
        })
        .select("id")
        .single();
    made.push(retired!.id);

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: current } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `${taken} two`,
            stamps_required: 6,
            reward: "A free tea",
            is_active: true,
        })
        .select("id")
        .single();
    made.push(current!.id);

    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        // The database refuses it outright.
        const clash = await admin.from("stamp_card_programs").update({ name: taken }).eq("id", current!.id);
        expect(clash.error?.code, "one name per business, closed cards included").toBe("23505");

        // And the dashboard says so in words rather than failing quietly.
        await page.goto(`/business/${businessId}/stamp-card/${current!.id}/edit`);
        await page.locator("#card-name").fill(taken);
        await page.getByRole("button", { name: "Save changes" }).click();

        await page.waitForURL(`**/business/${businessId}/stamp-card?error=name`, { timeout: 20_000 });
        await expect(page.getByText(/You have had a card with that name before/)).toBeVisible();

        const { data: kept } = await admin
            .from("stamp_card_programs")
            .select("name")
            .eq("id", current!.id)
            .single();
        expect(kept!.name, "the card kept its own name").toBe(`${taken} two`);
    } finally {
        for (const id of made) await admin.from("stamp_card_programs").delete().eq("id", id);
    }
});

// A business's own two colours, and a stamp that looks like what it
// sells. Both are chosen in the same picker the poster uses.
test("a card can be saved in the business's own colours, with any stamp", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: onOffer } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of onOffer ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Own colours ${Date.now()}`,
            stamps_required: 9,
            reward: "A free trim",
            card_colour: "sky",
            stamp_icon: "check",
            is_active: true,
        })
        .select("id")
        .single();

    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        await page.goto(`/business/${businessId}/stamp-card/${program!.id}/edit`);

        await page.getByRole("button", { name: "Your own colours" }).click();
        const dialog = page.getByRole("dialog");
        await dialog.getByLabel("Band colour, as a hex code").fill("#0B5FFF");
        await dialog.getByLabel("Stamps colour, as a hex code").fill("#FFD400");
        await dialog.getByRole("button", { name: "Use these colours" }).click();
        await expect(dialog).toBeHidden();

        // A stamp for a barber, which the first icons never had.
        await page.getByRole("button", { name: "Scissors" }).click();

        const preview = page.locator("aside").filter({ hasText: "The card customers carry" });
        await expect(preview.locator('[data-slot="card-band"]')).toHaveCSS(
            "background-color",
            "rgb(11, 95, 255)",
        );

        await page.getByRole("button", { name: "Save changes" }).click();
        await page.waitForURL(`**/business/${businessId}/stamp-card?saved=1`, { timeout: 20_000 });

        const { data: saved } = await admin
            .from("stamp_card_programs")
            .select("card_colour, card_header, card_accent, stamp_icon")
            .eq("id", program!.id)
            .single();
        expect(saved).toEqual({
            card_colour: "custom",
            card_header: "#0B5FFF",
            card_accent: "#FFD400",
            stamp_icon: "scissors",
        });

        // And the card a customer would see is drawn in them — the same
        // card as the preview, down to the sample code and its QR.
        // The whole card, with its sample code and QR, is drawn where
        // it is being decided: mockup 94 shows a tile on the list and
        // the full thing on the edit and build screens.
        await page.goto(`/business/${businessId}/stamp-card/${program!.id}/edit`);
        // The card leads with the reward now, not "N stamps for ...".
        const card = page.locator("article").filter({ hasText: "A free trim" }).first();
        await expect(card.locator('[data-slot="card-band"]')).toHaveCSS("background-color", "rgb(11, 95, 255)");
        await expect(card).toContainText("4F8A2C91D0");
        await expect(card.locator("svg").last()).toBeVisible();

        // Back on one of the eight, the hexes are cleared rather than
        // left behind for a card that is no longer custom.
        await page.goto(`/business/${businessId}/stamp-card/${program!.id}/edit`);
        await page.getByRole("button", { name: "Mint" }).click();
        await page.getByRole("button", { name: "Save changes" }).click();
        await page.waitForURL(`**/business/${businessId}/stamp-card?saved=1`, { timeout: 20_000 });

        const { data: named } = await admin
            .from("stamp_card_programs")
            .select("card_colour, card_header, card_accent")
            .eq("id", program!.id)
            .single();
        expect(named).toEqual({ card_colour: "mint", card_header: null, card_accent: null });
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// The moment the whole thing is for: the stamp lands on the customer's
// phone while they are still holding it out, not the next time they
// open the page. Staff press the button on their own phone; this proves
// the other screen answers on its own.
test("a stamp lands on the customer's open card", async ({ browser }) => {
    test.setTimeout(120_000);
    const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Live stamp ${Date.now()}`,
            stamps_required: 6,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const { data: card } = await admin
        .from("stamp_cards")
        .insert({ program_id: program!.id, user_id: customerUserId })
        .select("card_code")
        .single();

    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    const staff = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        // The customer's card, open and left alone from here on.
        await customer.goto(`/stamp-card/${program!.id}`);
        await expect(customer.getByRole("img", { name: "0 of 6 stamps" })).toBeVisible({
            timeout: 20_000,
        });

        await staff.goto(`/stamp/${card!.card_code}`);
        await staff.getByRole("button", { name: "Add a stamp" }).click();
        await expect(staff.getByText("Stamp added")).toBeVisible({ timeout: 20_000 });

        // No reload, no second press, no navigation.
        // Allows for the page's own JavaScript arriving from a cold dev
        // server: the card only listens once it has.
        await expect(
            customer.getByRole("img", { name: "1 of 6 stamps" }),
            "the card counted it",
        ).toBeVisible({
            timeout: 30_000,
        });
        await expect(customer.getByText("Stamp added"), "and said so").toBeVisible();

        // And it is a moment, not a sticker: the message clears itself.
        await expect(customer.getByText("Stamp added")).toBeHidden({ timeout: 20_000 });
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// A card in the list is a thing to open: somebody at a counter wants it
// filling the screen, not sharing one with the rest of their wallet.
test("the card in the list opens its own page, and the name still opens the business", async ({ browser }) => {
    test.setTimeout(120_000);
    const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Opens ${Date.now()}`,
            stamps_required: 6,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    // Anything this customer was still holding goes first. Every spec
    // in this file makes what it needs, so a card left over belongs
    // to nobody -- and an attempt of this one that timed out before
    // its finally ran leaves exactly the card that makes the list
    // ambiguous on the retry. The suite runs one worker, so there is
    // nothing else mid-sentence with these.
    await admin.from("stamp_cards").delete().eq("user_id", customerUserId);
    await admin.from("stamp_cards").insert({ program_id: program!.id, user_id: customerUserId });

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await page.goto("/dashboard/stamp-cards");

        // A real press on the stamps themselves, which is anywhere on
        // the card but the name. Nothing there is a link of its own,
        // so this lands on the card. The press is a raw one at a
        // point because the card lays a link over itself: pressing
        // the stamps through a locator would be refused as covered,
        // which is the thing being checked.
        //
        // The card is found by the link to this program, not by the
        // stamps alone. Every spec in this file shares one customer,
        // so "0 of 6 stamps" matched two cards in the list under the
        // whole suite and boundingBox() failed on the ambiguity --
        // once an hour, and never on its own.
        const card = page
            .locator("li")
            .filter({ has: page.locator(`a[href="/stamp-card/${program!.id}"]`) });
        const stamps = card.getByRole("img", { name: "0 of 6 stamps" });
        await expect(stamps).toBeVisible();

        const box = await stamps.boundingBox();
        await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
        await expect(page).toHaveURL(new RegExp(`/stamp-card/${program!.id}$`), { timeout: 20_000 });

        await page.goBack();

        // Found and pressed in one go, and retried. This list is live
        // (components/stamp-cards-live.tsx): it calls router.refresh()
        // whenever the subscription answers, and every spec in this
        // file shares one customer. A refresh between resolving the
        // link and pressing it detaches the element, and the press
        // then waits out the whole test on something that is no
        // longer in the page.
        await expect(async () => {
            await page.getByRole("link", { name: "E2E Test Business", exact: true }).click({ timeout: 5_000 });
            // A shop's page is its handle now (20270327090000).
            await expect(page).toHaveURL(/\/@[a-z0-9-]+$/, { timeout: 5_000 });
        }).toPass({ timeout: 30_000 });
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// A card asks the database what it says now whenever it starts
// listening, and again when a phone wakes up in somebody's hand. That
// answer can arrive late — a slow connection at a counter is all it
// takes — by which time a stamp has already landed by Realtime, and the
// answer describes the card as it was before it. Holding the answer
// back is the whole test: without it the count walked backwards in
// front of somebody who had just watched it go up, and stayed wrong.
test("a late answer about the card cannot undo a stamp that has landed", async ({ browser }) => {
    test.setTimeout(120_000);
    const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: open } = await admin
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of open ?? []) {
        await admin.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    // One open card per business, and every spec shares one.
    // See tests/stamp-card-helpers.ts.
    await closeOpenCards(admin, businessId);
    const { data: program } = await admin
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Late answer ${Date.now()}`,
            stamps_required: 6,
            reward: "a free coffee",
            is_active: true,
        })
        .select("id")
        .single();

    const { data: card } = await admin
        .from("stamp_cards")
        .insert({ program_id: program!.id, user_id: customerUserId })
        .select("card_code")
        .single();

    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    const staff = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

    try {
        // Every answer the card gets is taken now and handed over eight
        // seconds later, which is what a bad signal does to it.
        let taken = 0;
        let delivered = 0;

        await customer.route(
            (url) => url.pathname.includes("/rest/v1/stamp_cards") && url.search.includes("stamps"),
            async (route) => {
                const response = await route.fetch();
                const body = await response.text();
                taken++;
                await new Promise((resolve) => setTimeout(resolve, 8_000));
                await route.fulfill({ response, body });
                delivered++;
            },
        );

        await customer.goto(`/stamp-card/${program!.id}`);
        await expect(customer.getByRole("img", { name: "0 of 6 stamps" })).toBeVisible({ timeout: 20_000 });

        await staff.goto(`/stamp/${card!.card_code}`);
        await staff.getByRole("button", { name: "Add a stamp" }).click();
        await expect(staff.getByText("Stamp added")).toBeVisible({ timeout: 20_000 });

        await expect(customer.getByRole("img", { name: "1 of 6 stamps" }), "the stamp landed").toBeVisible({
            timeout: 30_000,
        });

        // Those answers were taken before the stamp and are still in
        // the air. Wait for every one to be delivered — there is no
        // point asserting before the card has had the chance to take a
        // wrong one — and then the card should be exactly where it was.
        expect(taken, "the card asked at least once").toBeGreaterThan(0);
        await expect(async () => {
            expect(delivered, "every held answer delivered").toBe(taken);
        }).toPass({ timeout: 30_000, intervals: [250] });

        await expect(customer.getByRole("img", { name: "1 of 6 stamps" }), "and ignored every one").toBeVisible();
        await expect(customer.getByRole("img", { name: "0 of 6 stamps" }), "never going back").toHaveCount(0);
    } finally {
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

// A poster aimed at the card puts it straight on the phone of somebody
// standing at the counter. Any other poster of theirs lands on the
// business page, where the card is there to join — a longer walk, and
// most people don't take it. The stamp card page said nothing either way.
test("a card with no poster pointing at it says so, and stops once one does", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const cardName = `E2E Poster prompt ${Date.now()}`;
    let programId: string | null = null;

    try {
        // One open card per business, and every spec shares one.
        // See tests/stamp-card-helpers.ts.
        await closeOpenCards(admin, businessId);
        const { data: program, error } = await admin
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                name: cardName,
                stamps_required: 9,
                reward: "a free coffee",
                is_active: true,
            })
            .select("id")
            .single();
        expect(error, "the card was set up").toBeNull();
        programId = program!.id;

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/business/${businessId}/stamp-card`);

        const prompt = page.getByText("No poster opens this card yet");
        await expect(prompt).toBeVisible({ timeout: 20_000 });

        // Straight to the designer with the card chosen. A poster made
        // before this one existed sends them to a form set to the
        // business page, which is the choice they just made.
        // first(): the same link is offered in more than one place on
        // this page now that both spell the target the wizard knows
        // (H4). Any one of them being there is the point.
        await expect(
            page.locator(`a[href="/business/${businessId}/posters/new?for=stamp_card"]`).first(),
        ).toBeVisible();

        // A poster aimed at the business page is not a way into the card,
        // so it does not count.
        const { data: code } = await admin
            .from("qr_codes")
            .insert({ business_id: businessId, label: `E2E prompt ${Date.now()}` })
            .select("id")
            .single();

        await page.reload();
        await expect(prompt).toBeVisible({ timeout: 20_000 });

        // Pointed at the card, it is. Keyed on the poster existing rather
        // than being printed: the dashboard checklist carries it from
        // here to the printer.
        await admin.from("qr_codes").update({ stamp_card_program_id: programId }).eq("id", code!.id);

        await page.reload();
        await expect(page.getByRole("heading", { name: "Stamp card", exact: true })).toBeVisible({ timeout: 20_000 });
        await expect(prompt).toHaveCount(0);

        await admin.from("qr_codes").delete().eq("id", code!.id);
    } finally {
        if (programId) await admin.from("stamp_card_programs").delete().eq("id", programId);
    }
});

// A card that outlived the plan that bought it. Every other screen knew:
// customers were told "Not taking new members", /posters explained it per
// poster. The page named after the card said "On offer", counted its
// members and offered a stamp box — so a business wondering why nobody
// new was joining looked here first and was told everything was fine.
test("the card page says when the plan has closed the card", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    let programId: string | null = null;

    const { data: subscriptions } = await admin
        .from("subscriptions")
        .select("id, status")
        .eq("business_id", businessId);

    const paying = (subscriptions ?? []).filter((row) =>
        ["trialing", "active", "past_due"].includes(row.status),
    );

    try {
        // One open card per business, and every spec shares one.
        // See tests/stamp-card-helpers.ts.
        await closeOpenCards(admin, businessId);
        const { data: program, error } = await admin
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                name: `E2E Plan Closed ${Date.now()}`,
                stamps_required: 8,
                reward: "a free coffee",
                is_active: true,
            })
            .select("id")
            .single();

        expect(error, "the card was set up").toBeNull();
        programId = program!.id;

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        // On Pro it says what it always said.
        await page.goto(`/business/${businessId}/stamp-card`);
        await expect(page.getByText("On offer", { exact: false }).first()).toBeVisible({ timeout: 20_000 });
        await expect(page.getByText("Your card is closed to new customers")).toHaveCount(0);

        for (const row of paying) {
            await admin.from("subscriptions").update({ status: "canceled" }).eq("id", row.id);
        }

        const { data: stillPro } = await admin.rpc("business_has_pro", {
            requested_business_id: businessId,
        });

        expect(stillPro, "the business must be on Free or this proves nothing").toBe(false);

        await page.reload();

        await expect(
            page.getByText("Your card is closed to new customers"),
        ).toBeVisible({ timeout: 20_000 });

        await expect(page.getByText("Not taking new members", { exact: false }).first()).toBeVisible();

        // Stamping is not what Pro buys: the holders already
        // collecting carry on, and the way to stamp them -- Home --
        // stays.
        await expect(page.getByRole("link", { name: "Go to Home" })).toBeVisible();
    } finally {
        for (const row of paying) {
            await admin.from("subscriptions").update({ status: row.status }).eq("id", row.id);
        }

        if (programId) await admin.from("stamp_card_programs").delete().eq("id", programId);
    }
});
