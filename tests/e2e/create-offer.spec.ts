import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

test.use({ storageState: BUSINESS_AUTH });

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

// The editor (docs/restyle/mockups/57): a kind is chosen from pills and
// the boxes that kind needs appear. Nothing here is typed as a headline
// -- `title` and `discount` are both built by offerHeadline() on save,
// which is why these tests look the offer up by the words it built.

const describedAs = "An offer created by the automated E2E test suite.";
const terms = "Valid during automated tests only. One per customer.";

// 15% off <item>, which is also the headline it saves under.
async function fillPercentOff(page: import("@playwright/test").Page, item: string) {
    await page.getByRole("button", { name: "Percentage off", exact: true }).click();
    await page.locator("#kindValue").fill("15");
    await page.locator("#kindItem").fill(item);
    await page.locator("#description").fill(describedAs);
    await page.locator("#expiresAt").fill("2030-12-31");
    await page.locator("#terms").fill(terms);
}

// Every day starts switched on, so weekdays means switching the weekend
// off rather than switching five days on.
async function weekdayMornings(page: import("@playwright/test").Page) {
    for (const day of ["Sat", "Sun"]) {
        await page.getByRole("button", { name: day, exact: true }).click();
    }

    await page.locator("#availableUntil").fill("10:00");
}

const preview = (page: import("@playwright/test").Page) =>
    page.getByRole("complementary", { name: "How customers will see it" });

const putItLive = (page: import("@playwright/test").Page) =>
    page.getByRole("button", { name: "Put it live" });

// Finds what the form just built, since the business never typed a title.
async function savedAs(businessId: string, headline: string) {
    const { data } = await admin()
        .from("offers")
        .select(
            "id, kind, kind_value, kind_item, kind_condition, title, discount, description, terms, availability, available_days, available_from, available_until, audience, schedule_days, expires_at",
        )
        .eq("business_id", businessId)
        .eq("title", headline)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

    return data;
}

test("business owner can create a new offer", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const headline = "15% off E2E test coffee";

    await page.goto(`/business/${businessId}/offers/new`);
    // No kind is chosen for anybody, so the form opens with pills and
    // nothing under them.
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    await fillPercentOff(page, "E2E test coffee");
    await weekdayMornings(page);

    // The ticket beside the form is the thing customers will read, so
    // it has to say the same as what saves.
    // Exact: the ticket says the headline, and the sentence under it
    // says the headline again inside a longer line.
    await expect(preview(page).getByText(headline, { exact: true })).toBeVisible();
    await expect(preview(page).getByText("Weekdays, until 10am", { exact: true })).toBeVisible();

    await putItLive(page).click();

    // An offer goes up when the shop presses publish: no queue, no wait.
    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const made = await savedAs(businessId, headline);

    try {
        // The kind is saved beside the headline built from it, so an
        // offer can be filtered by type and the headline cannot be
        // mistyped.
        expect(made!.kind).toBe("percent_off");
        expect(Number(made!.kind_value)).toBe(15);
        expect(made!.kind_item).toBe("E2E test coffee");
        expect(made!.discount, "built from the kind").toBe(headline);
        expect(made!.title, "and the title is the same words").toBe(headline);

        // What the business actually wrote, kept as written.
        expect(made!.description).toBe(describedAs);
        expect(made!.terms).toBe(terms);
        expect(made!.expires_at).toBe("2030-12-31");

        // When it can be used, in the columns and in the one line
        // customers read.
        expect(made!.available_days).toEqual([1, 2, 3, 4, 5]);
        expect(made!.available_from, "an open start").toBeNull();
        expect(made!.available_until).toBe("10:00:00");
        expect(made!.audience).toBe("everyone");
        expect(made!.availability).toBe("Weekdays, until 10am");

        // Saying when it runs isn't asking the till to enforce it.
        expect(made!.schedule_days, "nothing enforced").toBeNull();
    } finally {
        await admin().from("offers").delete().eq("id", made!.id);
    }
});

// An offer with no end date is allowed, and expires_at carries the null
// rather than a date far enough away to look like one.
test("an offer can run until the shop stops it", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const headline = "15% off E2E test forever";

    await page.goto(`/business/${businessId}/offers/new`);
    // No kind is chosen for anybody, so the form opens with pills and
    // nothing under them.
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    await fillPercentOff(page, "E2E test forever");

    // Emptying the date is a real answer, said by its own pill.
    await page.getByRole("button", { name: "Runs until I stop it" }).click();
    await expect(page.locator("#expiresAt")).toHaveValue("");

    // Nothing to count down to, so the ticket says nothing about an end.
    await expect(preview(page).getByText(/^Ends /)).toHaveCount(0);

    await putItLive(page).click();
    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const made = await savedAs(businessId, headline);

    try {
        expect(made!.expires_at, "no end date at all").toBeNull();
    } finally {
        await admin().from("offers").delete().eq("id", made!.id);
    }
});

// "Something else" is the only way to write a headline by hand, for the
// offers none of the kinds fit.
test("an offer that fits no type is written out in full", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const headline = "3rd half price E2E";

    await page.goto(`/business/${businessId}/offers/new`);
    // No kind is chosen for anybody, so the form opens with pills and
    // nothing under them.
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    await page.getByRole("button", { name: "Something else", exact: true }).click();

    // Only this kind has a headline box at all, and it has no number.
    await page.locator("#discount").fill(headline);
    await expect(page.locator("#kindValue")).toHaveCount(0);

    await page.locator("#description").fill(describedAs);
    await page.locator("#expiresAt").fill("2030-12-31");
    await page.locator("#terms").fill(terms);

    await putItLive(page).click();
    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const made = await savedAs(businessId, headline);

    try {
        expect(made!.kind).toBe("other");
        expect(made!.discount, "exactly as it was written").toBe(headline);
        expect(
            [made!.kind_value, made!.kind_item, made!.kind_condition],
            "nothing else to save",
        ).toEqual([null, null, null]);
    } finally {
        await admin().from("offers").delete().eq("id", made!.id);
    }
});

// "Who's it for?" is the other half of the line, and the only thing on
// the form that says it.
test("an offer for new customers only says so on its card", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const headline = "15% off E2E test newcomers";

    await page.goto(`/business/${businessId}/offers/new`);
    // No kind is chosen for anybody, so the form opens with pills and
    // nothing under them.
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    await fillPercentOff(page, "E2E test newcomers");
    await page.getByRole("button", { name: "New customers only", exact: true }).click();

    // Every day left switched on is the same as no days at all, so the
    // line reads "Any time" rather than listing all seven.
    await expect(preview(page).getByText("Any time · New customers only")).toBeVisible();

    await putItLive(page).click();
    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const made = await savedAs(businessId, headline);

    try {
        expect(made!.audience).toBe("new_customers");
        expect(made!.available_days, "any time, so no days").toBeNull();
        expect(made!.availability).toBe("Any time · New customers only");
    } finally {
        await admin().from("offers").delete().eq("id", made!.id);
    }
});

// H2: "Save for later" used to send no request, show no message and
// stay on the page, so Drafts stayed at zero. The publish path had an
// invalid-callback that said what failed; the draft path called
// handleSubmit with no second argument, so anything that failed
// validation vanished.
//
// This is the case it was found in: a Free business that already has a
// live offer, where saving a draft is the only thing the screen offers.
test("a draft saves, and says so if it cannot", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.goto(`/business/${businessId}/offers/new`);
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    // Enough to be a draft and nothing more: no small print, which is
    // what H1 made optional, and no end date.
    await page.getByRole("button", { name: "Percentage off", exact: true }).click();
    await page.locator("#kindValue").fill("10");
    await page.locator("#kindItem").fill("E2E draft coffee");

    await page.getByRole("button", { name: /^Save for later$/ }).click();

    // It says what happened, and says draft rather than live.
    await expect(page.getByRole("heading", { name: "Saved for later" })).toBeVisible({
        timeout: 20_000,
    });
    await expect(page.getByText(/in Drafts, where nobody can see it/)).toBeVisible();

    // And it is a draft on the list, not a live offer.
    await page.goto(`/business/${businessId}/offers`);
    await expect(page.getByText(/Drafts \((?!0\))/)).toBeVisible({ timeout: 15_000 });
});

// And the other half: a failure is never silent.
test("a headline too long says so under the field", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.goto(`/business/${businessId}/offers/new`);
    await page.getByRole("button", { name: "Something else", exact: true }).click();
    await page.locator("#discount").fill("x".repeat(400));
    await page.getByRole("button", { name: /^Save for later$/ }).click();
    await page.waitForTimeout(1500);

    await expect(page.getByText(/can be up to \d+ characters/)).toBeVisible({ timeout: 15_000 });
});
