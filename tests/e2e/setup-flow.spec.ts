import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { BUSINESS_AUTH, STATE_PATH } from "../global-setup";
import { setupSteps, type SetupState } from "../../lib/setup-steps";

// A business that has done none of it. Spelled out rather than cast, so
// a step added to SetupState has to be answered here too.
const NOTHING_DONE: SetupState = {
    hasLogo: false,
    choseHandle: false,
    choseColour: false,
    hasDescription: false,
    hasAddress: false,
    hasHours: false,
    hasCover: false,
    sentForReview: false,
    hasOffer: false,
};

// However many the flow has, read from the list itself.
const STEPS = setupSteps(NOTHING_DONE);
const done = (finished: number) => `${finished} of ${STEPS.length} done`;

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

// Finishing a page is a journey, not a list: one thing at a time, beside a
// picture of the page it is becoming.
test("a business finishes its page in the flow, and it goes to us by itself", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const name = `E2E Setup Flow ${Date.now()}`;
    let businessId: string | undefined;

    try {
        // A business with nothing on its page yet. However it got here —
        // claimed from a preview or signed up by its owner — this is the
        // state it starts in, and these are the steps.
        const { data: business, error } = await admin()
            .from("businesses")
            .insert({
                name,
                category: "Testing",
                approval_status: "pending",
                created_by: state.businessUserId,
            })
            .select("id")
            .single();
        expect(error, "could not seed the business").toBeNull();
        businessId = business!.id;

        await admin().from("business_members").insert({
            business_id: businessId,
            user_id: state.businessUserId,
            role: "owner",
        });

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
        await page.goto(`/business/setup/${businessId}?welcome=1`);

        // It opens on the first thing that is missing, and shows the page
        // being built beside it.
        await expect(page.getByRole("heading", { name: /Let's finish your page/ })).toBeVisible({ timeout: 15_000 });
        // The flow opens on the handle now, not the logo: /@handle made
        // the address the first thing asked, because it is the one thing
        // here that is hard to change once it is in a bio.
        await expect(page.getByRole("heading", { name: STEPS[0].title, level: 2 })).toBeVisible();
        await expect(page.getByText(done(0)).first()).toBeVisible();
        await expect(page.getByText("Your page so far").first()).toBeVisible();
        await expect(page.getByText(name).first()).toBeVisible();

        // One is suggested from their name, and keeping it is the answer
        // most will give.
        await page.getByRole("button", { name: /^(Keep|Use) this one$/ }).click();

        await expect(page.getByRole("heading", { name: "Pick your colour", level: 2 })).toBeVisible();
        await page.getByRole("button", { name: "Use this colour" }).click();

        await expect(page.getByRole("heading", { name: "Add your logo", level: 2 })).toBeVisible();

        // A picture can wait; the words can't.
        await page.getByRole("button", { name: "I'll add it later" }).click();

        await expect(page.getByRole("heading", { name: "Say what you're known for", level: 2 })).toBeVisible();
        await page.locator("#setup-description").fill("A corner bakery, open since Tuesday.");
        // The page beside them fills in as they type.
        await expect(page.getByText("A corner bakery, open since Tuesday.")).toBeVisible();
        await page.getByRole("button", { name: "Save and continue" }).click();

        await expect(page.getByRole("heading", { name: "Where to find you", level: 2 })).toBeVisible();
        // The handle, the colour and the description.
        await expect(page.getByText(done(3)).first()).toBeVisible();
        await page.locator("#setup-address-1").fill("12 Cotham Hill");
        await page.locator("#region").selectOption("Cotham");
        await page.locator("#postalCode").fill("BS6 6DF");
        await page.getByRole("button", { name: "Save and continue" }).click();

        // Hours: open every day, the quickest honest answer.
        await expect(page.getByRole("heading", { name: "When you're open", level: 2 })).toBeVisible();
        for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) {
            await page.getByRole("group", { name: `${day} open or closed` }).getByRole("button", { name: "Open" }).click();
        }
        await page.getByRole("button", { name: "Save and continue" }).click();

        await expect(page.getByRole("heading", { name: "The photo across the top", level: 2 })).toBeVisible();
        await page.getByRole("button", { name: "I'll add one later" }).click();

        // No send step: the description, the address and the hours are
        // the three that make a listing, and filling the last of them is
        // what puts the page in front of us
        // (20270123090000_the_queue_fills_itself.sql). Both pictures were
        // left for later and neither holds it up — a business with no
        // logo to hand could otherwise never go live.
        await expect(page.getByRole("heading", { name: "Send your page to us", level: 2 })).toHaveCount(0);
        await expect(page.getByRole("button", { name: `Send ${name} for review` })).toHaveCount(0);
        // And now the address and the hours on top of those three. Both
        // pictures were left for later and the first offer is not part
        // of this flow.
        await expect(page.getByText(done(5))).toBeVisible({ timeout: 15_000 });

        // A hand-off nobody is told about would be worse than the button
        // it replaced, so the flow says it as it happens.
        await expect(page.getByText(`${name} is with us`)).toBeVisible();

        const { data: sent } = await admin()
            .from("businesses")
            .select("review_requested_at")
            .eq("id", businessId)
            .single();
        expect(sent!.review_requested_at, "the page asked to be read, with nothing pressed").not.toBeNull();

        // The flow saves from the browser, so the only record of which
        // steps somebody finished — and which they merely opened — is the
        // one it writes as it goes. The admin funnel is built on it.
        const { data: events, error: eventsError } = await admin()
            .from("onboarding_events")
            .select("step, event")
            .eq("business_id", businessId);

        expect(
            eventsError?.message ?? "",
            "apply supabase/migrations/20261211090000_onboarding_funnel.sql first",
        ).not.toMatch(/onboarding_events/);

        const completed = (events ?? []).filter((row) => row.event === "step_completed").map((row) => row.step);
        const viewed = (events ?? []).filter((row) => row.event === "step_viewed").map((row) => row.step);

        expect(completed, "the steps they finished").toEqual(
            expect.arrayContaining(["description_added", "address_added", "hours_added"]),
        );
        expect(viewed, "and the ones they were shown").toEqual(
            expect.arrayContaining(["logo_added", "cover_added"]),
        );

        await page.close();
    } finally {
        if (businessId) await admin().from("businesses").delete().eq("id", businessId);
    }
});
