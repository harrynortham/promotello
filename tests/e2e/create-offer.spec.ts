import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import sharp from "sharp";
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

// H7. "Something free, a cookie, when they buy any latte" reopened in
// Edit with "When they buy" empty -- the column was in neither the
// form's type nor its select -- so pressing Save changed the offer
// without saying so. And the description, which we write when the box
// is left empty, was carried back in as if they had typed it: edit the
// headline and the poster's line, the public page and the staff redeem
// screen all kept the old deal.
test("an offer opened in Edit and saved unchanged is unchanged", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    await page.goto(`/business/${businessId}/offers/new`);
    await expect(page.getByRole("button", { name: "Something free", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    // The offer from the brief, condition and all. No description, so
    // we write it.
    await page.getByRole("button", { name: "Something free", exact: true }).click();
    await page.locator("#kindItem").fill("E2E round trip cookie");
    await page.locator("#kindCondition").fill("any latte");
    await page.locator("#expiresAt").fill("2030-12-31");
    await putItLive(page).click();

    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const { data: made } = await admin
        .from("offers")
        .select("id, kind_item, kind_condition, discount, description, description_generated")
        .eq("business_id", businessId)
        .eq("kind_item", "E2E round trip cookie")
        .single();

    expect(made!.kind_condition, "the condition is stored").toBe("any latte");
    expect(made!.description_generated, "we wrote the description").toBe(true);
    expect(made!.description).toContain("any latte");

    try {
        await page.goto(`/business/${businessId}/offers/${made!.id}/edit`);

        // It opens with the condition in the box, which is the bug.
        await expect(page.locator("#kindCondition")).toHaveValue("any latte", { timeout: 20_000 });

        await page.getByRole("button", { name: "Save changes" }).click();

        // A save sends them back to the list.
        await expect(page).toHaveURL(new RegExp(`/business/${businessId}/offers$`), {
            timeout: 20_000,
        });

        const { data: after } = await admin
            .from("offers")
            .select("kind_condition, discount, description, description_generated, kind_item")
            .eq("id", made!.id)
            .single();

        // Saving without touching anything changes nothing.
        expect(after!.kind_condition, "the condition survived").toBe("any latte");
        expect(after!.kind_item).toBe(made!.kind_item);
        expect(after!.discount, "the headline survived").toBe(made!.discount);
        expect(after!.description, "the description survived").toBe(made!.description);
        expect(after!.description_generated, "still ours to rewrite").toBe(true);

        // And the half that was stale: change the offer and the
        // description we wrote follows it, so the poster's line, the
        // public page and the staff redeem screen cannot disagree with
        // the headline above them.
        await page.goto(`/business/${businessId}/offers/${made!.id}/edit`);
        await expect(page.locator("#kindItem")).toHaveValue("E2E round trip cookie", {
            timeout: 20_000,
        });

        await page.locator("#kindItem").fill("E2E round trip brownie");
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(page).toHaveURL(new RegExp(`/business/${businessId}/offers$`), {
            timeout: 20_000,
        });

        const { data: moved } = await admin
            .from("offers")
            .select("discount, description, description_generated")
            .eq("id", made!.id)
            .single();

        expect(moved!.discount, "the headline moved").toContain("brownie");
        expect(moved!.description, "and the description with it").toContain("brownie");
        expect(moved!.description, "nothing of the old deal is left").not.toContain("cookie");
        expect(moved!.description, "the condition is still in it").toContain("any latte");
        expect(moved!.description_generated).toBe(true);
    } finally {
        await admin.from("offers").delete().eq("id", made!.id);
    }
});

// H8. An offer from 18:00 until 09:00 passed the form and failed on
// insert, and what the business read was the raw
// 'new row for relation "offers" violates check constraint
// "offers_availability_check"'. Three constraints demanded the end be
// later in the day than the start, which a pub's happy hour never is.
test("an offer can run from the evening into the next morning", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    await page.goto(`/business/${businessId}/offers/new`);
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    await fillPercentOff(page, "E2E overnight pint");
    await page.locator("#availableFrom").fill("18:00");
    await page.locator("#availableUntil").fill("01:00");

    // The ticket reads the right way round before it is saved.
    await expect(preview(page).getByText("Every day, 6pm–1am", { exact: true })).toBeVisible();

    await putItLive(page).click();

    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const { data: saved } = await admin
        .from("offers")
        .select("id, available_from, available_until, availability")
        .eq("business_id", businessId)
        .eq("kind_item", "E2E overnight pint")
        .single();

    try {
        expect(saved!.available_from).toBe("18:00:00");
        expect(saved!.available_until).toBe("01:00:00");
        expect(saved!.availability).toBe("Every day, 6pm–1am");
    } finally {
        await admin.from("offers").delete().eq("id", saved!.id);
    }
});

// And the other half of H8: the form still refuses the one window that
// cannot mean "past midnight", and says so under its own field rather
// than letting the database answer.
test("an offer whose start and end are the same time says so on the form", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.goto(`/business/${businessId}/offers/new`);
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    await fillPercentOff(page, "E2E zero length");
    await page.locator("#availableFrom").fill("18:00");
    await page.locator("#availableUntil").fill("18:00");
    await putItLive(page).click();

    await expect(page.getByText(/start and end times are the same/)).toBeVisible({
        timeout: 15_000,
    });
    // Nothing of the database's words.
    await expect(page.getByText(/constraint|relation/)).toHaveCount(0);
});

// M13. The filter said "Live (1)" about a paused offer -- one nobody
// could claim -- directly above a card reading "Paused by you". And
// the place picker said "1 live offer" about the same one.
test("a paused offer is counted as paused, not live", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    const { data: offer, error } = await admin
        .from("offers")
        .insert({
            business_id: businessId,
            title: "M13 paused offer",
            discount: "Free flat white",
            description: "Paused, and counted as such.",
            terms: "Once per customer.",
            kind: "freebie",
            kind_item: "flat white",
            availability: "Any time",
            approval_status: "approved",
            paused_at: new Date().toISOString(),
        })
        .select("id")
        .single();

    if (error) throw new Error(`offer: ${error.message}`);

    try {
        await page.goto(`/business/${businessId}/offers`);

        // Its own filter, with it in.
        const paused = page.getByRole("button", { name: /^Paused \(/ });
        await expect(paused).toBeVisible({ timeout: 20_000 });
        await expect(paused).not.toHaveText(/\(0\)/);

        // Narrowing to Paused shows it.
        await paused.click();
        // The paused pile lists offers by title.
        await expect(page.getByText("M13 paused offer").first()).toBeVisible();
        // And says nothing untrue about dates it hasn't got.
        await expect(page.getByText(/Ended (undefined|Invalid)/)).toHaveCount(0);

        // And it is not in Live, nor in Live's count.
        const live = page.getByRole("button", { name: /^Live \(/ });
        const countOf = async () =>
            Number(((await live.textContent()) ?? "").match(/\((\d+)\)/)?.[1] ?? -1);

        const withPaused = await countOf();

        await live.click();
        await expect(page.getByText("M13 paused offer")).toHaveCount(0);

        // The number itself, which is what the bug was: unpause it and
        // Live goes up by one, so the paused one was never in it.
        await admin.from("offers").update({ paused_at: null }).eq("id", offer!.id);
        await page.reload();

        await expect(live).toBeVisible({ timeout: 20_000 });
        expect(await countOf(), "unpausing adds one to Live").toBe(withPaused + 1);
    } finally {
        await admin.from("offers").delete().eq("id", offer!.id);
    }
});

// From the brief's "Not yet tested": offers and photos.
//
// The answer is that the product already assumed them -- every offer
// card is drawn around a photo, all 35 offers in the database had one,
// and OfferImageField had been written and connected to nothing since
// the editor was rebuilt from mockup 57. So the only businesses that
// could not put a photo on an offer were real ones.
test("an offer can carry a photo, and does not have to", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    // A real landscape photo, made here rather than fetched. It has to
    // be big enough to fill the picker's 16:10 frame -- a 2x2 PNG left
    // "Use this image" disabled, which is the cropper doing its job.
    const png = await sharp({
        create: { width: 960, height: 600, channels: 3, background: { r: 200, g: 170, b: 120 } },
    })
        .png()
        .toBuffer();

    await page.goto(`/business/${businessId}/offers/new`);
    await expect(page.getByRole("button", { name: "Percentage off", exact: true })).toBeVisible({
        timeout: 15_000,
    });

    // The field is there at all, which it was not.
    await expect(page.getByText("A photo").first()).toBeVisible();
    // And says it is optional, rather than carrying a required star.
    await expect(page.getByText("(optional)").first()).toBeVisible();
    // The whole box is the button, and it says what it is for (246).
    await expect(page.getByRole("button", { name: /Add a photo/ })).toBeVisible();
    await expect(page.getByText("Landscape works best. JPG, PNG or WebP.")).toBeVisible();

    await fillPercentOff(page, "E2E photo latte");
    await page.locator("#image").setInputFiles({
        name: "latte.png",
        mimeType: "image/png",
        buffer: png,
    });

    // "Line it up" opens on its own, because people were choosing a
    // photo and walking on without confirming it.
    await expect(page.getByRole("dialog", { name: "Line it up" })).toBeVisible();
    await page.getByRole("button", { name: "Use this photo" }).click();

    // And then the field says so, with what can be done to it
    // underneath. The photo itself is a thumbnail since 11 Dec: the
    // offer card in the preview shows it at full size.
    await expect(page.getByText("Photo added")).toBeVisible();
    await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();

    // It also reaches the preview's card, above the band, the way the
    // offer's own page draws it. The preview says "How customers will
    // see it", and it was showing a card with no photograph on it.
    const preview = page.getByRole("complementary", { name: "How customers will see it" });
    const onTheCard = preview.locator("img");

    await expect(onTheCard).toHaveCount(1);
    // Nothing is uploaded until Publish, so this is the photo held in
    // this browser, not one fetched back from storage.
    await expect(onTheCard).toHaveAttribute("src", /^blob:/);

    // Taking it off takes it off the card too.
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(onTheCard).toHaveCount(0);

    // Put it back for the rest of the test.
    await page.locator("#image").setInputFiles({
        name: "latte.png",
        mimeType: "image/png",
        buffer: png,
    });
    await page.getByRole("button", { name: "Use this photo" }).click();
    await expect(onTheCard).toHaveCount(1);

    await putItLive(page).click();
    await expect(page.getByRole("heading", { name: "Your offer is live" })).toBeVisible({
        timeout: 20_000,
    });

    const { data: made } = await admin
        .from("offers")
        .select("id, image_url")
        .eq("business_id", businessId)
        .eq("kind_item", "E2E photo latte")
        .single();

    try {
        expect(made!.image_url, "the photo reached the offer").toBeTruthy();
        expect(made!.image_url).toContain("offer-images");
    } finally {
        await admin.from("offers").delete().eq("id", made!.id);
    }
});
