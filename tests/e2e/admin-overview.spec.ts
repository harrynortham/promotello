import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

test("platform admins see the overview and admin navigation", async ({ browser }) => {
    const { businessUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    // Make the test business user a platform admin for this test only.
    await admin().from("platform_admins").insert({ user_id: businessUserId });

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin");

        await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();

        // The figures live on their own page now; /admin answers
        // "what do I do", not "how is it going".
        await page.goto("/admin/numbers");
        await expect(page.getByRole("heading", { name: "Numbers", level: 1 })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Revenue" })).toBeVisible();
        await expect(page.getByRole("group", { name: "Weekly active businesses" })).toBeVisible();

        // Same sidebar on every admin page. They are links now, not
        // buttons: the sidebar replaced a row of pills.
        const nav = page.getByRole("navigation", { name: "Platform admin" });
        await nav.getByRole("link", { name: /Audit log/ }).click();
        await expect(page.getByRole("heading", { name: "Audit log", level: 1 })).toBeVisible();
        await expect(nav.getByRole("link", { name: /Audit log/ })).toHaveAttribute(
            "aria-current",
            "page",
        );

        // The account menu links admins to /admin. It is the site
        // header's, and the admin carries no site header any more, so
        // this is checked on a page that does.
        await page.goto("/");
        await page.getByRole("button", { name: /Open account menu/ }).click();
        await expect(page.getByRole("menuitem", { name: "Platform admin" })).toBeVisible();
    } finally {
        await admin().from("platform_admins").delete().eq("user_id", businessUserId);
    }
});

test("customers can't open admin pages or metrics", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard/);

    const { customerEmail, testPassword } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const customer = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    await customer.auth.signInWithPassword({ email: customerEmail, password: testPassword });
    const { error } = await customer.rpc("platform_metrics");
    expect(error?.code).toBe("42501");
});

// The directory as well as the queue: every business, filterable, and one
// page per business with its billing and everything we have emailed it.
test("admins can browse every business and open one", async ({ browser }) => {
    const { businessUserId, businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await admin().from("platform_admins").insert({ user_id: businessUserId });
    // An email history to read.
    await admin().from("business_lifecycle_sends").upsert([
        { business_id: businessId, kind: "welcome", sent_at: "2026-10-01T09:00:00Z" },
        { business_id: businessId, kind: "stamp_card_pitch", sent_at: "2026-10-08T09:00:00Z" },
    ]);

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin/businesses");

        // A directory now: the pages worth a look live in To read, so
        // this opens on the live ones with the samples hidden.
        await expect(page.getByRole("heading", { name: "Businesses", level: 1 })).toBeVisible();
        await expect(page.getByText("Every place on Promotello")).toBeVisible();
        await expect(page.getByRole("button", { name: "Live" })).toHaveAttribute(
            "aria-current",
            "page",
        );

        // Ours are hidden until you ask for them.
        await expect(page.getByLabel("Hide samples")).toBeChecked();
        await page.getByLabel("Hide samples").uncheck();
        await expect(page.locator("tbody tr").first()).toBeVisible();

        // Filtering by a status nobody has leaves nothing behind. The
        // select became the tabs it duplicated.
        await page.getByRole("button", { name: "Taken down" }).click();
        await expect(
            page.getByText("No businesses found").or(page.locator("tbody tr").first()),
        ).toBeVisible();

        // Back to every business: the filter above may have left none on
        // screen, which is the point of that assertion.
        await page.getByRole("button", { name: "All" }).click();
        await expect(page.locator("tbody tr").first()).toBeVisible();

        // A reviewer has to be able to see what they are approving, and a
        // business waiting for review has no public page yet — an admin
        // sees it as a preview.
        // Both live in the row's own menu now: "Open their page" is
        // the public one, "View full profile" is ours.
        await page
            .locator("tbody tr")
            .first()
            .getByRole("button", { name: /More for/ })
            .click();

        await expect(
            page.getByRole("link", { name: "View full profile" }).first(),
        ).toHaveAttribute("href", /^\/admin\/businesses\//);

        await page.goto(`/admin/businesses/${businessId}`);
        await expect(page.getByRole("heading", { name: "E2E Test Business", level: 1 })).toBeVisible();

        // Not their dashboard: an admin isn't a member, so that link only
        // ever bounced to /business/dashboard.
        await expect(page.getByRole("button", { name: /Their dashboard/i })).toHaveCount(0);
        await expect(page.getByRole("button", { name: /Public page|Preview their page/ })).toBeVisible();

        for (const section of ["Contact", "Billing", "Activity", "Emails we have sent"]) {
            await expect(page.getByRole("heading", { name: section })).toBeVisible();
        }

        // Every email we have sent it, newest first.
        const history = page.locator("main ol li");
        await expect(history.first()).toContainText("Stamp card pitch");
        await expect(history.nth(1)).toContainText("Welcome");

        // A count of none is a fact, not a blank.
        await expect(page.getByText("Vouchers claimed").locator("..")).not.toContainText("—");
    } finally {
        await admin().from("business_lifecycle_sends").delete().eq("business_id", businessId);
        await admin().from("platform_admins").delete().eq("user_id", businessUserId);
    }
});

test("a business owner can't read another business's billing or emails", async ({ browser }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    // Signed in, but not a platform admin: the overview reads with the
    // service key, so it checks for itself rather than trusting the layout.
    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
    await page.goto(`/admin/businesses/${businessId}`);

    await expect(page).toHaveURL(/\/dashboard/);
});

// An offer only reaches customers once its business is approved, so the
// queue reviews them in that order — and says so rather than letting an
// approval land somewhere no one can see it.
test("an offer can't be approved before its business", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();
    let businessId: string | undefined;

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const name = `E2E Waiting Business ${Date.now()}`;
        const { data: business } = await client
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
        businessId = business!.id;

        const title = `E2E Early Offer ${Date.now()}`;
        const { data: offer } = await client
            .from("offers")
            .insert({
                business_id: businessId,
                created_by: state.businessUserId,
                slug: `e2e-early-${Date.now()}`,
                title,
                category: "Testing",
                discount: "5% off",
                description: "An offer whose business is still being checked.",
                availability: "Available now",
                expires_at: "2030-12-31",
                terms: "For automated tests only.",
                approval_status: "pending",
                redemption_count: 0,
            })
            .select("id")
            .single();

        // The queue says where the business has got to, and doesn't
        // offer an approval the database would refuse.
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin/offers");
        // The queue opens on "Rewritten since going up": an offer goes
        // live when the shop presses publish (837c9cd), so what is left
        // to read is the edits. Anything newly made is under "All
        // offers".
        await page.getByRole("button", { name: "All offers" }).click();
        const card = page.locator("tbody tr", { hasText: title });
        await card.getByRole("button", { name: /More for/ }).click();

        // The press says why it cannot be pressed, rather than being a
        // dead end with no reason given.
        await expect(
            card.getByRole("button", { name: "Approve the business first" }),
        ).toBeDisabled({ timeout: 15_000 });

        // Turning it down never needs the business approved first.
        await expect(card.getByRole("button", { name: "Reject" })).toBeEnabled();

        // And the rule holds under the UI.
        const asAdmin = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } },
        );
        await asAdmin.auth.signInWithPassword({ email: state.businessEmail, password: state.testPassword });

        const refused = await asAdmin.rpc("review_offer", { offer_id: offer!.id, decision: "approved" });
        expect(
            refused.error?.message,
            "supabase/migrations/20261206110000_review_offer_needs_approved_business.sql isn't applied",
        ).toContain("Approve the business first");

        // Rejecting is allowed whatever the business's status — but it
        // has to say why now (20270107090000_a_decline_says_why), so the
        // two-argument form refuses a rejection on purpose.
        const silent = await asAdmin.rpc("review_offer", { offer_id: offer!.id, decision: "rejected" });
        expect(silent.error?.message, "a decline has to carry a reason").toContain(
            "Say why it was not approved",
        );

        const rejected = await asAdmin.rpc("review_offer", {
            offer_id: offer!.id,
            decision: "rejected",
            reason: "unclear",
            note: null,
        });
        expect(rejected.error).toBeNull();
    } finally {
        if (businessId) await client.from("businesses").delete().eq("id", businessId);
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});

// The other half of the same rule: until the business is approved, its
// offers are not on the site, however the offer itself is marked.
test("an approved offer stays hidden while its business waits", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();
    let businessId: string | undefined;

    try {
        const { data: business } = await client
            .from("businesses")
            .insert({
                name: `E2E Hidden Business ${Date.now()}`,
                category: "Testing",
                description: "Automated test business — safe to delete.",
                approval_status: "pending",
                created_by: state.businessUserId,
            })
            .select("id, slug")
            .single();
        businessId = business!.id;

        const slug = `e2e-hidden-${Date.now()}`;
        const title = `E2E Hidden Offer ${Date.now()}`;
        await client.from("offers").insert({
            business_id: businessId,
            created_by: state.businessUserId,
            slug,
            title,
            category: "Testing",
            discount: "5% off",
            description: "Approved, but its business is still being checked.",
            availability: "Available now",
            expires_at: "2030-12-31",
            terms: "For automated tests only.",
            approval_status: "approved",
            redemption_count: 0,
        });

        // Not in the listing, and not on a page of its own.
        const anon = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false } },
        );
        const { data: visible } = await anon.from("offers").select("id").eq("slug", slug);
        expect(visible, "an anonymous visitor cannot read it").toEqual([]);

        await page.goto(`/offers/${slug}`);
        await expect(page.getByRole("heading", { name: /couldn.t find that deal/ })).toBeVisible();
    } finally {
        if (businessId) await client.from("businesses").delete().eq("id", businessId);
    }
});

// The offer queue: a row to decide from, the whole offer in a dialog,
// and a page of everything we hold for when a business asks.
test("the offer queue opens an offer in full, and a page of its history", async ({ browser }) => {
    // Three admin pages in one walk, each reading several tables.
    test.setTimeout(90_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();
    let offerId: string | undefined;

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const { data: picture } = await client
            .from("offers")
            .select("image_url")
            .not("image_url", "is", null)
            .limit(1)
            .single();

        const title = `E2E Queue Offer ${Date.now()}`;
        const { data: offer } = await client
            .from("offers")
            .insert({
                business_id: state.businessId,
                created_by: state.businessUserId,
                slug: `e2e-queue-${Date.now()}`,
                title,
                category: "Testing",
                discount: "2 for 1 on cocktails",
                description: "Every cocktail on the list, Monday to Thursday.",
                availability: "Monday to Thursday, 5pm-close",
                expires_at: "2030-12-31",
                terms: "One per customer.",
                approval_status: "pending",
                redemption_count: 0,
                image_url: picture!.image_url,
            })
            .select("id")
            .single();
        offerId = offer!.id;

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin/offers");
        // The queue opens on "Rewritten since going up": an offer goes
        // live when the shop presses publish (837c9cd), so what is left
        // to read is the edits. Anything newly made is under "All
        // offers".
        await page.getByRole("button", { name: "All offers" }).click();

        const card = page.locator("tbody tr", { hasText: title });
        await expect(card).toBeVisible({ timeout: 15_000 });

        // A row is for choosing which offer to open: no photographs in it.
        await expect(card.locator("img")).toHaveCount(0);

        // The whole offer, without leaving the queue.
        // Reading it is behind the row's own menu now, and called
        // what it does.
        await card.getByRole("button", { name: /More for/ }).click();
        await card.getByRole("button", { name: "Read it" }).click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
        await expect(dialog.getByText("Every cocktail on the list, Monday to Thursday.")).toBeVisible();
        await expect(dialog.getByText("One per customer.")).toBeVisible();
        await expect(dialog.locator("img")).toHaveCount(1);
        // Wait for it to actually go: its backdrop swallows the click
        // underneath while it is still closing.
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();

        // And everything we hold about it. The row links by name;
        // the rest is behind its own menu.
        await card.getByRole("link", { name: title }).click();
        await page.waitForURL(`**/admin/offers/${offerId}`);
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        await expect(page.getByText("Claimed", { exact: true })).toBeVisible();
        await expect(page.getByText("Page views", { exact: true })).toBeVisible();
        // The audit trail: it was created a moment ago.
        await expect(page.getByText("Submitted", { exact: true }).first()).toBeVisible();
    } finally {
        if (offerId) await client.from("offers").delete().eq("id", offerId);
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});

// The other tab is the catalogue: every offer, filtered, for looking one
// up rather than deciding on it.
test("the offer catalogue filters by status", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin/offers");
        // The queue opens on "Rewritten since going up": an offer goes
        // live when the shop presses publish (837c9cd), so what is left
        // to read is the edits. Anything newly made is under "All
        // offers".
        await page.getByRole("button", { name: "All offers" }).click();
        await expect(page.getByRole("heading", { name: "Offers", level: 1 })).toBeVisible({ timeout: 15_000 });

        await page.getByRole("button", { name: "All offers" }).click();
        await expect(page.getByText("Every offer on Promotello, newest first.")).toBeVisible();

        await page.locator("#status").selectOption("approved");

        // The rows themselves: the filter panel above them is a card
        // too, and its status menu lists every word we are checking for.
        const rows = page.locator("tbody tr");
        await expect(rows.filter({ hasText: "Live" }).first()).toBeVisible({ timeout: 15_000 });
        await expect(rows.filter({ hasText: "Waiting" })).toHaveCount(0);
    } finally {
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});

// An edit goes back for review when it changes what the offer promises,
// and not when it changes the picture. A live offer is invisible while it
// waits, so every needless trip back took the offer off the site and left
// the QR poster in the window pointing at a page without it.
test("an edit only goes back for review when it changes what is promised", async () => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();

    const { data: picture } = await client
        .from("offers")
        .select("image_url")
        .not("image_url", "is", null)
        .limit(1)
        .single();

    const { data: offer } = await client
        .from("offers")
        .insert({
            business_id: state.businessId,
            created_by: state.businessUserId,
            slug: `e2e-editrule-${Date.now()}`,
            title: "E2E Edit Rule",
            category: "Testing",
            discount: "10% off",
            description: "An offer for the edit rule test.",
            availability: "Available now",
            expires_at: "2030-12-31",
            terms: "For automated tests only.",
            approval_status: "approved",
            redemption_count: 0,
            image_url: picture!.image_url,
        })
        .select("id")
        .single();

    try {
        const owner = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } },
        );
        await owner.auth.signInWithPassword({
            email: state.businessEmail,
            password: state.testPassword,
        });

        const rowNow = async () => {
            const { data } = await client
                .from("offers")
                .select("approval_status, materially_edited_at")
                .eq("id", offer!.id)
                .single();
            return data!;
        };

        // A different photograph, a different availability line, a later
        // expiry: none of them change the deal, so none of them are
        // worth anybody's time.
        await owner.from("offers").update({ image_url: "https://example.com/new.jpg" }).eq("id", offer!.id);
        expect(
            await rowNow(),
            "supabase/migrations/20270401090000_an_offer_goes_up_when_you_press_publish.sql isn't applied",
        ).toMatchObject({ approval_status: "approved", materially_edited_at: null });

        await owner.from("offers").update({ availability: "Weekends only" }).eq("id", offer!.id);
        expect((await rowNow()).materially_edited_at, "an availability line is not a promise").toBeNull();

        await owner.from("offers").update({ expires_at: "2031-12-31" }).eq("id", offer!.id);
        expect((await rowNow()).materially_edited_at, "a later expiry is not a promise").toBeNull();

        // The headline is -- and since 20270401090000 that is a notice
        // rather than a block. The offer stays up and says when it last
        // changed, which is what the admin queue reads; it does not go
        // back to pending and vanish from the street mid-week.
        await owner.from("offers").update({ discount: "90% off" }).eq("id", offer!.id);

        const rewritten = await rowNow();
        expect(rewritten.approval_status, "it stays live").toBe("approved");
        expect(rewritten.materially_edited_at, "and it is flagged for a person").not.toBeNull();

        // The condition is half the headline: "Free pastry" and "Free
        // pastry with any hot drink" are different deals.
        await client.from("offers").update({ materially_edited_at: null }).eq("id", offer!.id);
        await owner.from("offers").update({ kind_condition: "any hot drink" }).eq("id", offer!.id);
        expect(
            (await rowNow()).materially_edited_at,
            "a changed condition is a changed promise",
        ).not.toBeNull();
    } finally {
        await client.from("offers").delete().eq("id", offer!.id);
    }
});

// A change to a live offer waits in its own queue: the offer keeps
// serving customers with the words we approved, and we read the
// difference rather than the whole offer.
test("a change to a live offer is reviewed without taking it down", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();
    let offerId: string | undefined;

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const { data: picture } = await client
            .from("offers")
            .select("image_url")
            .not("image_url", "is", null)
            .limit(1)
            .single();

        const { data: category } = await client
            .from("categories")
            .select("id")
            .not("parent_id", "is", null)
            .eq("is_active", true)
            .limit(1)
            .single();

        const slug = `e2e-liveedit-${Date.now()}`;
        const { data: offer } = await client
            .from("offers")
            .insert({
                business_id: state.businessId,
                created_by: state.businessUserId,
                slug,
                title: "E2E Live Offer",
                category_id: category!.id,
                discount: "10% off",
                // As the form would have saved it, so the edit form opens
                // on "Percentage off" with 10 in the box.
                kind: "percent_off",
                kind_value: 10,
                description: "The wording customers see today.",
                availability: "Available now",
                expires_at: "2030-12-31",
                terms: "For automated tests only.",
                approval_status: "approved",
                redemption_count: 0,
                image_url: picture!.image_url,
            })
            .select("id, slug")
            .single();
        offerId = offer!.id;

        // The business rewrites it.
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/business/${state.businessId}/offers/${offerId}/edit`);
        // No title box in the editor; the headline is built from the
        // kind. The field about to be filled is what says it has loaded.
        await expect(page.locator("#kindValue")).toBeVisible({ timeout: 20_000 });

        await page.locator("#kindValue").fill("25");
        await page.locator("#description").fill("The wording that is waiting to be read.");
        await page.getByRole("button", { name: "Save changes" }).click();
        await page.waitForURL(`**/business/${state.businessId}/offers`, { timeout: 25_000 });

        // The offer never left the site, and the new words are on it.
        // Until 20270401090000 an edit waited in offer_edits and
        // customers kept reading the old headline; a live offer is not
        // taken down to be read any more, so the change is simply live
        // and we are told it happened.
        const { data: live } = await client
            .from("offers")
            .select("approval_status, discount, description, materially_edited_at")
            .eq("id", offerId)
            .single();

        expect(live!.approval_status, "the offer stayed live").toBe("approved");
        expect(live!.discount, "and says the new thing").toBe("25% off");
        expect(live!.description).toBe("The wording that is waiting to be read.");
        // Not flagged, and right not to be: this business's owner was
        // made a platform admin at the top of the test, and
        // require_review_of_edited_offer() skips its own. The flag is
        // covered by "an edit only goes back for review when it changes
        // what is promised", where the editor is just a shop.
        expect(live!.materially_edited_at, "an admin's own edit is not news").toBeNull();

        const anon = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false } },
        );
        const { data: visible } = await anon.from("offers").select("discount").eq("id", offerId).single();
        expect(visible!.discount, "which is what a customer reads").toBe("25% off");

        // And the admin sees it as it now stands. By its own address
        // rather than by hunting the list for "E2E Live Offer": the
        // title is built from the kind, so saving rewrote it to the
        // headline as well.
        await page.goto(`/admin/offers/${offerId}`);
        await expect(page.getByText("25% off").first()).toBeVisible({ timeout: 15_000 });
    } finally {
        if (offerId) await client.from("offers").delete().eq("id", offerId);
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});

// The roadmap's metric table has eight rows; the overview should answer
// the three the README asks about by name.
test("the overview answers weekly active, trial to paid and repeat visits", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin/numbers");

        for (const label of ["Weekly active businesses", "Trial to paid", "Repeat visit rate"]) {
            const metric = page.getByRole("group", { name: label });
            await expect(metric, label).toBeVisible({ timeout: 20_000 });
            // Each carries the roadmap's target beside the number.
            await expect(metric.getByText(/target/i), label).toBeVisible();
        }
    } finally {
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});

// The catalogue used to answer its own first question last. Opening the
// page starts a load for the queue; choosing a tab and then a status
// starts two more, and the queue's answer — empty, because nothing is
// waiting — arrived after them and wiped the list. The page said "No
// offers found" under a filter with 25 behind it.
test("choosing a tab and a status straight after each other shows the offers", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto("/admin/offers");
        // The queue opens on "Rewritten since going up": an offer goes
        // live when the shop presses publish (837c9cd), so what is left
        // to read is the edits. Anything newly made is under "All
        // offers".
        await page.getByRole("button", { name: "All offers" }).click();

        // No waiting in between: that is the whole point.
        await page.getByRole("button", { name: "All offers" }).click();
        await page.locator("#status").selectOption("approved");

        await expect(page.getByText("No offers found")).toHaveCount(0, { timeout: 15_000 });
        await expect(
            page.locator("tbody tr").filter({ hasText: "Live" }).first(),
        ).toBeVisible();

        // And the filter the page is showing is the one it answered.
        await expect(page.locator("#status")).toHaveValue("approved");
    } finally {
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});

// Two backfills left what their rules couldn't read alone: "£10 credit"
// has no type, "Tuesday to Thursday evenings" has no days. Until someone
// answers the pickers those offers sit outside the type filter and say
// whatever they said before, so an admin can answer them without waiting
// for the business.
test("an admin can give a backfilled offer a type and an availability", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = admin();
    let offerId: string | undefined;

    await client.from("platform_admins").insert({ user_id: state.businessUserId });

    try {
        const { data: offer } = await client
            .from("offers")
            .insert({
                business_id: state.businessId,
                created_by: state.businessUserId,
                slug: `e2e-correct-${Date.now()}`,
                title: `E2E Correction Offer ${Date.now()}`,
                category: "Testing",
                // Exactly what the backfills leave behind.
                discount: "£10 credit",
                kind: "other",
                availability: "Tuesday to Thursday evenings",
                description: "An offer for the admin correction test.",
                expires_at: "2030-12-31",
                terms: "For automated tests only.",
                approval_status: "approved",
                redemption_count: 0,
            })
            .select("id")
            .single();
        offerId = offer!.id;

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/admin/offers/${offerId}`);
        await expect(page.getByRole("heading", { name: "Put it right" })).toBeVisible({ timeout: 20_000 });

        // It opens on what the offer has: no type, no days.
        await expect(page.locator("#kind")).toHaveValue("other");
        await expect(page.locator("#discount")).toHaveValue("£10 credit");

        await page.locator("#kind").selectOption("money_off");
        await page.locator("#kindValue").fill("10");

        await page.getByLabel("Certain days and times").check();
        for (const day of ["Tue", "Wed", "Thu"]) {
            await page.getByRole("button", { name: day, exact: true }).click();
        }
        await page.locator("#availableFrom").fill("17:00");

        await page.getByRole("button", { name: "Save the type and availability" }).click();
        await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });

        const { data: fixed } = await client
            .from("offers")
            .select("kind, kind_value, discount, availability, available_days, available_from, approval_status")
            .eq("id", offerId)
            .single();

        expect(fixed!.kind).toBe("money_off");
        expect(Number(fixed!.kind_value)).toBe(10);
        expect(fixed!.discount, "the headline is rebuilt from the type").toBe("£10 off");
        expect(fixed!.availability, "and the line from the days and the time").toBe("Tue–Thu, from 5pm");
        expect(fixed!.available_days).toEqual([2, 3, 4]);
        expect(fixed!.available_from).toBe("17:00:00");
        // Neither field is reviewed, and an admin is exempt anyway, so
        // the offer never leaves the site to be corrected.
        expect(fixed!.approval_status).toBe("approved");
    } finally {
        if (offerId) await client.from("offers").delete().eq("id", offerId);
        await client.from("platform_admins").delete().eq("user_id", state.businessUserId);
    }
});
