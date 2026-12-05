import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { BUSINESS_AUTH, STATE_PATH } from "../global-setup";
import { signInWithCode } from "../sign-in";
import { NOTHING_DONE, setupSteps } from "../../lib/setup-steps";
import { closeOpenCards } from "../stamp-card-helpers";

const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
);


// However many the checklist has, read from the list itself.
const SETUP_STEPS = setupSteps(NOTHING_DONE).filter((step) => step.inSetupFlow).length;

test("a new owner goes from an empty dashboard to a set-up business", async ({ page }) => {
    test.setTimeout(120_000);

    const email = `e2e_onboarding_${Date.now()}@test.internal`;
    const password = "E2eTestPass1!";
    const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: "Jo Baker" },
    });
    expect(error).toBeNull();
    const userId = created.user!.id;

    try {
        await signInWithCode(page, email, "/business/dashboard");

        // No business yet: what this side of Promotello is, who they
        // are, and one clear next step.
        await expect(
            page.getByRole("heading", { name: /Let.s get your place on the street/, level: 1 }),
        ).toBeVisible({ timeout: 15_000 });
        await expect(
            page.getByRole("heading", { name: /^Welcome, Jo\./ }),
        ).toBeVisible();

        // And the promise under it is one the product keeps: a finished
        // page publishes itself (20270409090000).
        await expect(
            page.getByText(/Your page goes live the moment you finish setting it up/),
        ).toBeVisible();

        await page.getByRole("link", { name: "Set up my place" }).click();

        // The first screen of the same flow a claimed page starts in: a
        // name, a kind of business, and the page beside it taking the name
        // as it is typed. The old three-step wizard at /onboarding is a
        // redirect into this now.
        await page.waitForURL("**/business/setup/new");
        // Mockup 172: the heading asks what the place is called
        // rather than greeting them. Registration already has their
        // name, so step 1 does not ask for it again.
        await expect(
            page.getByRole("heading", { name: /What's your place called\?/ }),
        ).toBeVisible();
        await expect(page.getByText("Step 1 of 6")).toBeVisible();

        await page.getByRole("button", { name: /Carry on|different place/ }).click();
        await expect(page.getByText("The business name needs at least 2 characters.")).toBeVisible();

        await page.locator("#businessName").fill("E2E Onboarding Bakery");
        // The phone fold carries a second copy, hidden at this width.
        await expect(page.getByText("E2E Onboarding Bakery").last()).toBeVisible();
        // Mockup 172 asks the kind of place as seven buttons. A
        // bakery is not one of them, so it goes behind "Something
        // else", which opens the whole list rather than a text box.
        await page.getByRole("radio", { name: "Something else" }).click();
        await page.locator("#category").selectOption({ label: "Bakeries" });

        // Nothing has been created by filling the form in.
        const { count: early } = await admin
            .from("businesses")
            .select("id", { count: "exact", head: true })
            .eq("created_by", userId);
        expect(early).toBe(0);

        await page.getByRole("button", { name: /Carry on|different place/ }).click();

        // Client-side navigation: wait for the URL, not a full page load.
        await page.waitForURL(/\/business\/setup\/[0-9a-f-]+\?welcome=1/, { timeout: 20_000, waitUntil: "commit" });

        // Straight into finishing the page, with the page itself beside it.
        // Mockups 173 and 181: the handle and the colour are one
        // screen now, and it is step 2 of five rather than the first
        // of six pills.
        await expect(
            page.getByRole("heading", { name: /Pick your link and your colour/ }),
        ).toBeVisible({ timeout: 20_000 });
        // The page they are building is beside the form on a
        // desktop and behind "See your page so far" on a phone, so
        // the card itself is what to look for either way.
        await expect(page.getByRole("img", { name: "Your page so far" }).last()).toBeAttached();
        // The first step is the handle now -- "Your address on
        // Promotello" -- which arrived with /@handle. The logo is
        // third, so it is no longer what the page opens on.

        // Nothing is done yet — the address is a step like the rest now —
        // and a business that signs itself up is in exactly the state a
        // claimed page is.
        await expect(page.getByText("Step 2 of 6")).toBeVisible();

        // Six, not seven: sending is not a thing anybody does any more
        // (20270123090000_the_queue_fills_itself.sql), so the step that
        // asked for it is gone rather than renamed.
        await expect(page.getByRole("button", { name: "Send it" })).toHaveCount(0);
        await expect(page.getByRole("heading", { name: "Send your page to us", level: 2 })).toHaveCount(0);
        await expect(page.getByRole("button", { name: /Send .* for review/ })).toHaveCount(0);

        // They wrote this page themselves, so nothing on it is a guess of
        // ours and the dashboard mustn't say it is.
        await expect(page.getByText("We wrote")).toHaveCount(0);

        // Where you are, then what you are known for, then the door:
        // the flow builds the page in the order somebody would
        // describe it (lib/setup-steps.ts). The cover photo stopped
        // being a step in 20270408090000 -- the page has an empty
        // state that works and nothing waits on it.
        // Mockups 172 to 176 and 192 draw six steps and a bar, where
        // the old shell drew named pills. The bar is a real
        // progressbar, so what it says is what a screen reader hears
        // rather than six decorated divs.
        const bar = page.getByRole("progressbar");
        await expect(bar).toHaveAttribute("aria-valuemax", "6");
        await expect(bar).toHaveAttribute("aria-valuenow", "2");

        // The dashboard is a click away for anyone who would rather,
        // and opens on the same list as a card.
        // The old cream shell carried a "Finish later" link in its
        // header. Mockups 172 to 176 draw no way out of the flow at
        // all, so there is none to press -- what this is really
        // checking is that leaving and arriving at the dashboard
        // shows the same list as a card, which it still does.
        const madeId = new URL(page.url()).pathname.split("/").pop();
        await page.goto(`/business/${madeId}`);
        await expect(page.getByText(/\d+ down, \d+ to go\./)).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText("Add your logo")).toBeVisible();

        // The checklist used to end with "Send your page for review",
        // which is no longer anybody's job. What replaces it is the
        // sentence saying what does put the page in front of us.
        await expect(page.getByText("Send your page for review")).toHaveCount(0);
        await expect(page.getByText(/goes live on its own/)).toBeVisible();
    } finally {
        await admin.from("businesses").delete().eq("created_by", userId);
        await admin.auth.admin.deleteUser(userId);
    }
});

// This used to say the opposite: that a location had to be in a live
// city, in a listed area, with a postcode from that city's districts. All
// three refusals are gone (20270508090000). The postcode decides where a
// business is filed, so a town we do not know is not a mistake, an area
// nobody has used before is just a new area, and a postcode cannot
// disagree with a town.
//
// What is still true, and is what this checks as the business's own user
// rather than with the service role: a business can save its own address,
// whatever it says, and only a postcode that is not a postcode is
// refused. Where each one lands is filing-a-location.spec.ts.
test("a business can save its own address, and only a bad postcode is refused", async () => {
    const { freeBusinessId, businessEmail, testPassword } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    const owner = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    await owner.auth.signInWithPassword({ email: businessEmail, password: testPassword });

    const location = (city: string, region: string | null, postal_code: string) => ({
        business_id: freeBusinessId,
        name: "E2E location",
        address_line_1: "1 Test Street",
        city,
        region,
        postal_code,
        country_code: "GB",
    });

    const clear = () =>
        owner.from("business_locations").delete().eq("business_id", freeBusinessId).eq("name", "E2E location");

    try {
        // A town nobody has sorted. Saved, and their words are kept to
        // show on their page: the town column is what they typed now,
        // and city_id waits until somebody sorts the name.
        const theirOwnTown = await owner
            .from("business_locations")
            .insert(location("Kingswood", "Kingswood", "BS8 4AA"))
            .select("city, city_id")
            .single();

        expect(theirOwnTown.error?.message ?? null).toBeNull();
        expect(theirOwnTown.data!.city).toBe("Kingswood");
        expect(theirOwnTown.data!.city_id).toBeNull();
        await clear();

        // An area nobody has used before. Made, not refused.
        const newArea = await owner
            .from("business_locations")
            .insert(location("Bristol", "Somewhere New", "BS8 4AA"))
            .select("region")
            .single();

        expect(newArea.error?.message ?? null).toBeNull();
        expect(newArea.data!.region).toBe("Somewhere New");
        await clear();

        // No area at all, which is most of the businesses with no
        // neighbourhood to name.
        const noArea = await owner
            .from("business_locations")
            .insert(location("Bristol", null, "BS8 4AA"))
            .select("region")
            .single();

        expect(noArea.error?.message ?? null).toBeNull();
        expect(noArea.data!.region).toBeNull();
        await clear();

        // The postcode is written back the way people write it. The
        // town is not touched at all: it is the business's own word,
        // and the page shows it as typed, so "bristol" stays
        // "bristol" (docs/UK-WIDE-SORTING.md). Case is only ignored
        // when the name is matched, which is name_key's job.
        //
        // The area is the other way round. It is a choice from the
        // town's areas rather than free text, so file_location writes
        // back the area it matched: "clifton" lands in Clifton and
        // reads Clifton. That only happens once the town exists --
        // before a name is sorted there is nothing to match against,
        // and the words stay exactly as typed.
        const tidied = await owner
            .from("business_locations")
            .insert(location("bristol", "clifton", "bs8 4aa"))
            .select("city, region, postal_code")
            .single();

        expect(tidied.error?.message ?? null).toBeNull();
        expect(tidied.data).toEqual({ city: "bristol", region: "Clifton", postal_code: "BS8 4AA" });
        await clear();

        // The one refusal left.
        const notAPostcode = await owner.from("business_locations").insert(location("Bristol", "Clifton", "BS8"));

        expect(notAPostcode.error?.message).toContain("Enter a full postcode");
    } finally {
        await clear();
    }
});

// The checklist is a thing you finish. With every step done it leaves
// the dashboard rather than sitting there as a wall of ticks above the
// numbers that matter.
test("the setup checklist goes once there is nothing left to do", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const run = Date.now();
    let businessId: string | undefined;

    const { data: picture } = await admin
        .from("businesses")
        .select("logo_url, cover_image_url")
        .not("cover_image_url", "is", null)
        .limit(1)
        .single();

    // Its own town and area, rather than borrowing one: nothing is made
    // from a council any more, so a fresh database has none until
    // somebody sorts a name (docs/UK-WIDE-SORTING.md).
    const stamp = Date.now();

    const { data: city } = await admin
        .from("cities")
        .insert({ name: `E2E Town ${stamp}`, slug: `e2e-town-${stamp}` })
        .select("id, name")
        .single();

    const { data: area } = await admin
        .from("areas")
        .insert({ city_id: city!.id, name: `E2E Area ${stamp}`, slug: `e2e-area-${stamp}` })
        .select("id, name, city_id")
        .single();

    try {
        const { data: business } = await admin
            .from("businesses")
            .insert({
                name: `E2E Finished Business ${run}`,
                category: "Testing",
                description: "Everything on the checklist is done.",
                approval_status: "approved",
                created_by: state.businessUserId,
                logo_url: picture!.logo_url ?? picture!.cover_image_url,
                cover_image_url: picture!.cover_image_url,
                google_review_url: "https://g.page/r/e2e/review",
                // The checklist grew two steps with /@handle: picking
                // the address and picking the colour. "Everything is
                // done" has to mean all of them, or the checklist is
                // right to still be on screen.
                handle_chosen_at: new Date().toISOString(),
                // The column takes a hex, not a palette name.
                bio_accent: "#C8F53C",
                // Nothing can see inside an Instagram bio, so copying
                // the link is what ticks that step (20270408090000).
                // Without this the shop is seven of eight and right to
                // still see a card.
                bio_link_copied_at: new Date().toISOString(),
            })
            .select("id")
            .single();
        businessId = business!.id;

        // Pro, so the stamp card is allowed.
        await admin.from("subscriptions").insert({
            business_id: businessId,
            stripe_subscription_id: `sub_e2e_done_${run}`,
            stripe_customer_id: `cus_e2e_done_${run}`,
            status: "active",
        });

        // Owner, plus a second person so "invite your team" is done.
        await admin.from("business_members").insert([
            { business_id: businessId, user_id: state.businessUserId, role: "owner" },
            { business_id: businessId, user_id: state.customerUserId, role: "member" },
        ]);

        await admin.from("business_locations").insert({
            business_id: businessId,
            name: "Main",
            address_line_1: "1 Test Street",
            city: city!.name,
            city_id: area!.city_id,
            area_id: area!.id,
            region: area!.name,
            postal_code: "BS1 1AA",
            country_code: "GB",
        });

        // The checklist counts a photo of the place too, so a business
        // with "nothing left to do" has one.
        await admin.from("business_photos").insert({
            business_id: businessId,
            storage_path: `${businessId}/e2e-photo.jpg`,
        });

        await admin.from("business_hours").insert(
            [0, 1, 2, 3, 4, 5, 6].map((day) => ({
                business_id: businessId,
                day_of_week: day,
                is_closed: day === 0,
                opens_at: day === 0 ? null : "09:00",
                closes_at: day === 0 ? null : "17:00",
            })),
        );

        const { data: offer } = await admin
            .from("offers")
            .insert({
                business_id: businessId,
                created_by: state.businessUserId,
                slug: `e2e-finished-${run}`,
                title: "E2E Finished Offer",
                category: "Testing",
                discount: "10% off",
                description: "An offer so the checklist has one.",
                availability: "Available now",
                expires_at: "2030-12-31",
                terms: "For automated tests only.",
                approval_status: "approved",
                redemption_count: 0,
                image_url: picture!.cover_image_url,
            })
            .select("id, title")
            .single();

        // One open card per business, and every spec shares one.
        // See tests/stamp-card-helpers.ts.
        await closeOpenCards(admin, businessId!);
        const { data: program, error: stampCardError } = await admin
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                stamps_required: 9,
                reward: "a free coffee",
                is_active: true,
            })
            .select("id")
            .single();
        expect(stampCardError, "the stamp card was set up").toBeNull();

        // Printed, not made: the step ticks on poster_printed_at, which
        // the poster page sets when somebody prints it or saves the PDF.
        // A code sitting in the dashboard has never been in a window.
        //
        // Two of them, because "has a poster" is not one question. A
        // poster aimed at the business page is not a way into the card,
        // and a card poster is not an offer in a window. One printed
        // poster used to tick this step whatever it opened.
        const printed = new Date().toISOString();

        const { data: cardPoster } = await admin
            .from("qr_codes")
            .insert({
                business_id: businessId,
                label: "Till",
                stamp_card_program_id: program!.id,
                poster_printed_at: printed,
            })
            .select("id")
            .single();

        const { data: offerPoster } = await admin
            .from("qr_codes")
            .insert({
                business_id: businessId,
                label: "Front window",
                offer_id: offer!.id,
                poster_printed_at: printed,
            })
            .select("id")
            .single();

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/business/${businessId}`);

        // The dashboard itself is there. Today's h1 is the week in a
        // sentence now rather than the shop's name, so the rail is
        // what says which business this is.
        await expect(
            page
                .getByRole("navigation", { name: "Dashboard" })
                .getByText(`E2E Finished Business ${run}`),
        ).toBeVisible({ timeout: 20_000 });

        // Everything is done, so what is on screen is the card that
        // says so -- once (docs/restyle/mockups/92).
        await expect(page.getByText("You're set. Now let the street find you.")).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByText(/\d+ down, \d+ to go\./)).toHaveCount(0);

        // And it means once: pressing Got it puts Today back to the
        // ordinary page, through a reload.
        await page.getByRole("button", { name: "Got it" }).click();
        await expect(page.getByText("You're set. Now let the street find you.")).toHaveCount(0, {
            timeout: 20_000,
        });

        await page.reload();
        await expect(page.getByText("You're set. Now let the street find you.")).toHaveCount(0, {
            timeout: 20_000,
        });
        await expect(page.getByText(/\d+ down, \d+ to go\./)).toHaveCount(0);

        // One poster is the ask, however it is aimed: a business-page
        // poster still lands somebody where the offers and the card
        // both are. Take every printed poster away and the step is back
        // — named after the card, because that is the one worth making
        // first, and opening the designer on it rather than on an empty
        // form.
        await admin.from("qr_codes").delete().in("id", [cardPoster!.id, offerPoster!.id]);

        await page.reload();

        // The step has one name now, and what it is aimed at is in the
        // link rather than the words -- the card first, because that is
        // the one worth making, and it opens the designer on it rather
        // than on an empty form.
        await expect(page.getByText("Print a poster for your window")).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByText("7 down, 1 to go.")).toBeVisible();
        await expect(
            page.locator(`a[href="/business/${businessId}/posters/new?for=stamp_card"]`),
        ).toBeVisible();

        // With no card to hand out it opens on the offer instead.
        await admin.from("stamp_card_programs").delete().eq("id", program!.id);

        await page.reload();

        await expect(page.getByText("Print a poster for your window")).toBeVisible({
            timeout: 20_000,
        });
        await expect(
            page.locator(`a[href="/business/${businessId}/posters/new?for=${offer!.id}"]`),
        ).toBeVisible();
    } finally {
        if (businessId) await admin.from("businesses").delete().eq("id", businessId);
    }
});

// Two steps used to send someone to the full business profile page: tabs,
// nine fields, a save button at the bottom and no way back to the list
// they were working down. Each has a page of its own now, and saving
// returns to the dashboard with the step ticked.
test("the description and the address each have a page of their own", async ({ browser }) => {
    test.setTimeout(120_000);

    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const context = await browser.newContext({ storageState: BUSINESS_AUTH });
    const page = await context.newPage();

    const { data: before } = await admin
        .from("businesses")
        .select("description")
        .eq("id", businessId)
        .single();

    // So the checklist offers the step rather than a tick.
    await admin.from("businesses").update({ description: null }).eq("id", businessId);

    const dashboard = new RegExp(`/business/${businessId}$`);

    try {
        await page.goto(`/business/${businessId}`);
        await page.getByRole("link", { name: "Write it" }).click();

        await expect(page).toHaveURL(new RegExp(`/business/${businessId}/description$`));
        await expect(page.getByRole("heading", { name: "Describe your business", level: 1 })).toBeVisible();

        // The point of the page: nothing else to decide on it.
        // Only what is on screen: the router keeps the page they came
        // from mounted and hidden, so "main form" alone finds two.
        const describe = page.locator("main form:visible");
        await expect(describe).toHaveCount(1);
        await expect(describe.locator("#description")).toBeVisible();

        for (const field of ["Website", "Contact email", "Google review link", "Address line 1"]) {
            await expect(describe.getByLabel(field)).toHaveCount(0);
        }

        // It asks for something, so the step can't be "saved" still empty.
        await page.getByRole("button", { name: "Save description" }).click();
        await expect(page.getByText("Write a sentence or two about your business.")).toBeVisible();

        await page.locator("#description").fill("A corner bakery, open since Tuesday.");
        await page.getByRole("button", { name: "Save description" }).click();

        await expect(page).toHaveURL(dashboard);
        await expect(page.getByRole("link", { name: "Write it" })).toHaveCount(0);

        const { data: saved } = await admin
            .from("businesses")
            .select("description")
            .eq("id", businessId)
            .single();
        expect(saved!.description).toBe("A corner bakery, open since Tuesday.");

        // The address, which this business has never had — so this is also
        // the only place it can be added at all.
        await page.getByRole("link", { name: "Add them" }).click();

        await expect(page).toHaveURL(new RegExp(`/business/${businessId}/address$`));
        await expect(page.getByRole("heading", { name: "Add your address", level: 1 })).toBeVisible();

        const address = page.locator("main form:visible");
        await expect(address).toHaveCount(1);
        await expect(address.locator("#addressLine1")).toBeVisible();

        for (const field of ["Description", "Website", "Business name"]) {
            await expect(address.getByLabel(field)).toHaveCount(0);
        }

        // A postcode has to be a postcode, and that is the only thing
        // about an address this page refuses: it never disagrees with a
        // town, because the town is whatever the business says it is
        // (docs/UK-WIDE-SORTING.md).
        await page.locator("#addressLine1").fill("12 Cotham Hill");
        await page.locator("#postalCode").fill("BS6");
        await page.getByRole("button", { name: "Save address" }).click();
        await expect(page.getByText("Enter a full postcode, like BS7 8AA.")).toBeVisible();

        // The town is typed. Nothing fills it in any more, and nothing
        // waits on it being a town we know.
        await page.locator("#postalCode").fill("BS6 6DF");
        await page.locator("#city").fill("Bristol");
        await page.locator("#region").fill("Cotham");
        await page.getByRole("button", { name: "Save address" }).click();

        await expect(page).toHaveURL(dashboard);

        // The address and the hours are one step (20270408090000), so
        // saving the address does not tick it -- the step stays, and
        // the button now opens the half that is left.
        await expect(page.getByRole("link", { name: "Add them" })).toHaveAttribute(
            "href",
            `/business/${businessId}/hours`,
        );

        const { data: location } = await admin
            .from("business_locations")
            .select("address_line_1, city, region, postal_code, city_id, area_id")
            .eq("business_id", businessId)
            .single();

        expect(location).toMatchObject({
            address_line_1: "12 Cotham Hill",
            city: "Bristol",
            region: "Cotham",
            postal_code: "BS6 6DF",
        });
        // Saved in their own words, and filed because somebody has
        // already sorted "Bristol" in this council -- the seed does it,
        // as whoever ran To sort would (docs/UK-WIDE-SORTING.md).
        // Nothing is filed from a postcode: the postcode only says
        // which council to look the name up in.
        expect(location!.city).toBe("Bristol");
        expect(location!.region).toBe("Cotham");
        expect(location!.city_id).not.toBeNull();

        // And the town it filed into is the one that name was sorted
        // into, not one made from the council.
        const { data: town } = await admin
            .from("cities")
            .select("name")
            .eq("id", location!.city_id)
            .single();

        expect(town!.name).toBe("Bristol");
    } finally {
        await admin.from("business_locations").delete().eq("business_id", businessId);
        await admin.from("businesses").update(before!).eq("id", businessId);
        await context.close();
    }
});
