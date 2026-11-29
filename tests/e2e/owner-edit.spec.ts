import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";

// The shop page is the handle page now, and it is the same page for
// everybody who opens it. The owner-only edit links lived on
// /businesses/<slug>, which no individual business is served at any
// more -- mockups 84 to 86 give the dashboard one link per place, and
// editing happens there rather than on the page customers read.
//
// What still has to hold is the half of the old test that was about
// nobody else seeing them: this page must never grow an owner-only
// control by accident, because it is the page a stranger lands on.
test("a shop's page is the same page for everybody who opens it", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    // The hours block only renders when there are hours, so give it one:
    // a page with every block on it is the one worth checking.
    const { error: hoursError } = await admin
        .from("business_hours")
        .upsert(
            { business_id: state.businessId, day_of_week: 1, is_closed: false, opens_at: "09:00", closes_at: "17:00" },
            { onConflict: "business_id,day_of_week" },
        );
    expect(hoursError, "could not seed opening hours").toBeNull();

    const { data: current } = await admin
        .from("business_handles")
        .select("handle")
        .eq("business_id", state.businessId)
        .eq("is_current", true)
        .single();
    const home = `/@${current!.handle}`;

    try {
        // Its owner, a signed-in customer, and a stranger.
        for (const [who, storageState] of [
            ["its owner", BUSINESS_AUTH],
            ["a customer", CUSTOMER_AUTH],
            ["a stranger", undefined],
        ] as const) {
            const page = await (await browser.newContext({ storageState })).newPage();
            await page.goto(home);

            await expect(page.getByRole("heading", { level: 1 }), who).toBeVisible({ timeout: 15_000 });
            await expect(page.getByRole("button", { name: /^Edit your/ }), who).toHaveCount(0);
            await expect(page.getByRole("link", { name: /^Edit your/ }), who).toHaveCount(0);
            await expect(page.getByText("the way a customer sees it"), who).toHaveCount(0);
            await expect(
                page.getByRole("button", { name: "Back to your dashboard" }),
                who,
            ).toHaveCount(0);

            await page.close();
        }
    } finally {
        await admin.from("business_hours").delete().eq("business_id", state.businessId).eq("day_of_week", 1);
    }
});

// Availability used to be a free-text box, so most live offers carry a
// line nobody could write today: "Weekdays before 10am", "First visit
// only". The pickers can't open on those, so the form says what
// customers see and that saving replaces it.
test("an offer written before the pickers says what it says now", async ({ browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

    const { data: picture } = await admin
        .from("offers")
        .select("image_url")
        .not("image_url", "is", null)
        .limit(1)
        .single();

    const { data: category } = await admin.from("categories").select("id").not("parent_id", "is", null).limit(1).single();

    const { data: offer } = await admin
        .from("offers")
        .insert({
            business_id: state.businessId,
            created_by: state.businessUserId,
            slug: crypto.randomUUID(),
            title: "E2E Legacy Availability Offer",
            category: "Testing",
            category_id: category!.id,
            discount: "Free pastry",
            kind: "freebie",
            kind_item: "pastry",
            description: "An offer for the legacy availability test.",
            // The words a business typed, which no picker would produce.
            availability: "Weekdays before 10am",
            expires_at: "2030-12-31",
            terms: "For automated tests only.",
            approval_status: "approved",
            redemption_count: 0,
            image_url: picture!.image_url,
        })
        .select("id")
        .single();

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/business/${state.businessId}/offers/${offer!.id}/edit`);

        // The editor opens on the kind the offer was saved with. The
        // note that used to sit here -- "Customers currently see: ...
        // saving will replace it" -- went with the pickers it warned
        // about; the days and times are simply on screen now, and the
        // line they build replaces whatever was typed.
        await expect(
            page.getByRole("button", { name: "Something free", exact: true }),
        ).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });

        // Every day starts on, so weekdays means switching the weekend off.
        for (const day of ["Sat", "Sun"]) {
            await page.getByRole("button", { name: day, exact: true }).click();
        }
        await page.locator("#availableUntil").fill("10:00");

        await expect(
            page
                .getByRole("complementary", { name: "How customers will see it" })
                .getByText("Weekdays, until 10am", { exact: true }),
        ).toBeVisible();

        await page.getByRole("button", { name: "Save changes" }).click();
        await page.waitForURL(`**/business/${state.businessId}/offers`, { timeout: 25_000 });

        const { data: saved } = await admin
            .from("offers")
            .select("availability, available_days, available_until, approval_status")
            .eq("id", offer!.id)
            .single();

        expect(saved!.availability, "the typed line is replaced by the built one").toBe("Weekdays, until 10am");
        expect(saved!.available_days).toEqual([1, 2, 3, 4, 5]);
        expect(saved!.available_until).toBe("10:00:00");
        // Availability has never been one of the reviewed fields, so the
        // offer stays live rather than going back in the queue.
        expect(saved!.approval_status).toBe("approved");
    } finally {
        await admin.from("offers").delete().eq("id", offer!.id);
    }
});
