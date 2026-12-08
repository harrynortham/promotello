import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { BUSINESS_AUTH, STATE_PATH } from "../global-setup";
import { NOTHING_DONE, setupSteps } from "../../lib/setup-steps";


// However many the flow has, read from the list itself.
const STEPS = setupSteps(NOTHING_DONE).filter((step) => step.inSetupFlow);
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
        // Mockups 173 and 181: the flow opens on the first
        // unfinished step rather than a shell that greets them.
        await expect(
            page.getByRole("heading", { name: /Pick your link and your colour/ }),
        ).toBeVisible({ timeout: 15_000 });
        // The flow opens on the handle now, not the logo: /@handle made
        // the address the first thing asked, because it is the one thing
        // here that is hard to change once it is in a bio.
        // The old shell drew the step's own title as an h2 under the
        // page heading. The new one has a heading per screen.
        await expect(page.getByText("Step 2 of 6")).toBeVisible();
        await expect(page.getByText("Your page so far").last()).toBeVisible();
        // The phone fold carries a second copy, hidden at this width.
        await expect(page.getByText(name).last()).toBeVisible();

        // One is suggested from their name, and keeping it is the answer
        // most will give.
        // One screen saves both the link and the colour now.
        await page.getByRole("button", { name: "Carry on" }).click();

        // Mockups 174 and 182: where the door is. The hours used to
        // share this screen and are step 4 of their own now.
        await expect(page.getByRole("heading", { name: /Where are you\?/ })).toBeVisible();

        await page.locator("#setup-address-1").fill("12 Cotham Hill");
        await page.locator("#region").fill("Cotham");
        await page.locator("#postalCode").fill("BS6 6DF");

        // The postcode fills the town in, and it is a lookup: pressing
        // The form fills nothing in, so the town is typed. It used to
        // wait for a lookup to land here; there is nothing to wait for
        // (docs/UK-WIDE-SORTING.md, step 4).
        await expect(page.locator("#city")).toHaveValue("");
        await page.locator("#city").fill("Bristol");
        await page.locator("#region").fill("Bishopston");

        await page.getByRole("button", { name: "Carry on" }).click();

        // Mockups 192 and 193: the hours, step 4 of their own, with
        // three patterns over them. The seven-day editor is the third,
        // for a place whose Thursday is different.
        await expect(page.getByRole("heading", { name: /When are you open\?/ })).toBeVisible({
            timeout: 30_000,
        });
        await page.getByRole("button", { name: "Each day on its own" }).click();

        // One switch a row now, rather than Open and Closed buttons.
        for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) {
            const open = page.getByRole("switch", { name: `${day} open` });

            await expect(open).toBeVisible({ timeout: 30_000 });

            if ((await open.getAttribute("aria-checked")) !== "true") await open.click();
        }

        await page.getByRole("button", { name: "Carry on" }).click();

        // Mockups 175 and 183: the words and the logo together, step 5.
        await expect(page.getByRole("heading", { name: /Say what you're known for/ })).toBeVisible({
            timeout: 30_000,
        });
        await page.locator("#setup-description").fill("A corner bakery, open since Tuesday.");
        // The page beside them fills in as they type.
        await expect(page.getByText("A corner bakery, open since Tuesday.").last()).toBeVisible();
        await page.getByRole("button", { name: "Carry on" }).click();


        // No send step: the description and the address-and-hours step
        // are what make a listing, and filling the last of them is what
        // puts the page in front of us
        // (20270123090000_the_queue_fills_itself.sql). The logo was
        // left for later and does not hold it up — a business with none
        // to hand could otherwise never go live.
        // No send step, and no waiting. 20270503090000 made
        // finishing the page what publishes it, whoever built it, so
        // the last of the three is the moment it goes live rather
        // than the moment it joins a queue.
        await expect(page.getByRole("button", { name: /Send .* for review/ })).toHaveCount(0);

        // On to the offer, which is the step left: the bio link and
        // the poster are done away from this screen and are not in
        // the flow at all.
        await expect(page.getByText("Step 6 of 6")).toBeVisible({ timeout: 30_000 });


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
        // The cover photo stopped being a step in 20270408090000, and
        // the logo stopped being one of its own when the flow became
        // six: mockup 175 puts it beside the words, so what is seen is
        // that screen rather than a logo step.
        expect(viewed, "and the ones they were shown").toEqual(
            expect.arrayContaining(["hours_added", "description_added"]),
        );
        expect(viewed, "the cover is not a step").not.toContain("cover_added");
        expect(viewed, "and neither is the logo now").not.toContain("logo_added");

        await page.close();
    } finally {
        if (businessId) await admin().from("businesses").delete().eq("id", businessId);
    }
});

// H6. Step 2's Back pointed at /business/setup/new -- a blank step 1
// that creates. Anybody who pressed it, filled it in and carried on
// ended up with a second business; the QA account still has a "QA
// Duplicate Test" from exactly that.
test("Back on step 2 goes to this business's step 1, and makes no second one", async ({
    browser,
}) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const name = `E2E Back From Two ${Date.now()}`;
    let businessId: string | undefined;

    try {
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

        const owned = async () =>
            (
                await admin()
                    .from("businesses")
                    .select("id", { count: "exact", head: true })
                    .eq("created_by", state.businessUserId)
            ).count ?? 0;

        const before = await owned();

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        // Step 2 is where the flow opens: a business that exists has a
        // name already, so the link and the colour are the first thing
        // missing.
        await page.goto(`/business/setup/${businessId}?step=handle`);
        await expect(page.getByText("Step 2", { exact: false })).toBeVisible({ timeout: 20_000 });

        await page.getByRole("link", { name: /^Back$/ }).click();

        // Step 1 of this business, not a blank one, and filled in with
        // what it says now.
        await expect(page).toHaveURL(new RegExp(`/business/setup/${businessId}\\?step=name$`), {
            timeout: 20_000,
        });
        await expect(page.locator("#businessName")).toHaveValue(name, { timeout: 20_000 });

        // Editing updates this business rather than making another.
        const renamed = `${name} Renamed`;
        await page.locator("#businessName").fill(renamed);
        await page.getByRole("button", { name: /^Next$/ }).click();

        // Forward to step 2 again, which is where step 1 hands over.
        await expect(page).toHaveURL(new RegExp(`/business/setup/${businessId}\\?step=handle$`), {
            timeout: 20_000,
        });

        const { data: after } = await admin()
            .from("businesses")
            .select("name")
            .eq("id", businessId)
            .single();

        expect(after!.name, "the same business was renamed").toBe(renamed);
        expect(await owned(), "no second business was made").toBe(before);

        await page.close();
    } finally {
        if (businessId) await admin().from("businesses").delete().eq("id", businessId);
    }
});

// M6. The only feedback on step 2 was "It's yours", and only for the
// handle we had already made. A business that typed a taken one got
// nothing at all until it pressed Carry on, which then did not
// advance -- and oddsockcoffee, the shop in every screenshot on the
// marketing site, was free to register.
test("a taken or reserved link says so while you type", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const name = `E2E Handle Check ${Date.now()}`;
    let businessId: string | undefined;

    try {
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

        // Somebody else's handle to collide with.
        const { data: holder } = await admin()
            .from("business_handles")
            .select("handle")
            .neq("business_id", businessId)
            .eq("is_current", true)
            .limit(1)
            .maybeSingle();

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto(`/business/setup/${businessId}?step=handle`);
        await expect(page.locator("#handle")).toBeVisible({ timeout: 20_000 });

        // The marketing site's own shop, which anybody could have had.
        await page.locator("#handle").fill("oddsockcoffee");
        await expect(page.getByText(/That link is reserved/)).toBeVisible({ timeout: 20_000 });

        // And it will not go through on a press, silently or otherwise.
        await page.getByRole("button", { name: "Carry on" }).click();
        await expect(page.getByText(/That link is reserved/)).toBeVisible();
        await expect(page).toHaveURL(/step=handle/);

        if (holder) {
            await page.locator("#handle").fill(holder.handle as string);
            await expect(page.getByText(/That link is taken/)).toBeVisible({ timeout: 20_000 });
        }

        // Something nobody holds clears the message and says it's theirs.
        await page.locator("#handle").fill(`e2e-handle-${Date.now()}`);
        await expect(page.getByText(/That link is (taken|reserved)/)).toHaveCount(0, {
            timeout: 20_000,
        });
        await expect(page.getByText("It's yours")).toBeVisible({ timeout: 20_000 });

        await page.close();
    } finally {
        if (businessId) await admin().from("businesses").delete().eq("id", businessId);
    }
});

// M6, the release rule. A handle a business changes away from used to
// be kept for good so the old link redirects -- right for a page
// people have seen, wrong for setup, where nearly every handle change
// happens and nobody has seen anything. The QA run left
// @oddsockcoffee redirecting to a test business because of it.
//
// A pending business has no public page, so what it held for ten
// minutes was never reachable and is released. Anything reviewed keeps
// its history.
test("a handle changed during setup is released, not kept forever", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const stamp = Date.now();
    let businessId: string | undefined;

    try {
        const { data: business, error } = await admin()
            .from("businesses")
            .insert({
                name: `E2E Handle Release ${stamp}`,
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

        const first = `e2e-first-${stamp}`;
        const second = `e2e-second-${stamp}`;

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        const setHandle = async (handle: string) => {
            await page.goto(`/business/setup/${businessId}?step=handle`);
            await expect(page.locator("#handle")).toBeVisible({ timeout: 20_000 });
            await page.locator("#handle").fill(handle);
            await expect(page.getByText("It's yours")).toBeVisible({ timeout: 20_000 });
            await page.getByRole("button", { name: "Carry on" }).click();

            await expect
                .poll(
                    async () =>
                        (
                            await admin()
                                .from("business_handles")
                                .select("handle")
                                .eq("business_id", businessId!)
                                .eq("handle", handle)
                                .maybeSingle()
                        ).data?.handle ?? null,
                    { timeout: 30_000 },
                )
                .toBe(handle);
        };

        await setHandle(first);
        await setHandle(second);

        const { data: held } = await admin()
            .from("business_handles")
            .select("handle, is_current")
            .eq("business_id", businessId);

        const names = (held ?? []).map((row) => row.handle);

        expect(names, "the new handle is held").toContain(second);
        expect(names, "the one held only in setup is released").not.toContain(first);

        // And nothing of it is left to redirect.
        const stale = await page.request.get(`/@${first}`, { maxRedirects: 0 });
        expect(stale.status(), "the released handle leads nowhere").not.toBe(307);

        await page.close();
    } finally {
        if (businessId) await admin().from("businesses").delete().eq("id", businessId);
    }
});

// M12. Three things on the onboarding forms.
test("the onboarding forms label their fields and say what is wrong", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const stamp = Date.now();
    let businessId: string | undefined;

    try {
        const { data: business, error } = await admin()
            .from("businesses")
            .insert({
                name: `E2E Form Rules ${stamp}`,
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

        // The label is tied to its input, so getByLabel finds it --
        // which is the same thing a screen reader needs. It was a
        // <span>, so neither could.
        await page.goto(`/business/setup/${businessId}?step=name`);
        await expect(page.getByLabel("Business name")).toBeVisible({ timeout: 20_000 });
        await expect(page.getByLabel("Business name")).toHaveValue(`E2E Form Rules ${stamp}`);

        await page.goto(`/business/setup/${businessId}?step=handle`);
        await expect(page.getByLabel("Your link")).toBeVisible({ timeout: 20_000 });

        const link = page.getByLabel("Your link");

        // Each rule says its own thing. A long one used to report "A
        // link has no spaces", the first branch of a chain rather than
        // what happened.
        await link.fill("a".repeat(40));
        await expect(page.getByText(/up to 30 characters/)).toBeVisible();

        await link.fill("ab");
        await expect(page.getByText(/at least 3 characters/)).toBeVisible();

        // And a message clears when it stops being true, rather than
        // sitting there until the box is emptied.
        await link.fill("odd sock");
        await expect(page.getByText(/no spaces/)).toBeVisible();

        await link.fill(`e2e-fine-${stamp}`);
        await expect(page.getByText(/no spaces/)).toHaveCount(0);
        await expect(page.getByText(/up to 30 characters/)).toHaveCount(0);
        await expect(page.getByText(/at least 3 characters/)).toHaveCount(0);

        await page.close();
    } finally {
        if (businessId) await admin().from("businesses").delete().eq("id", businessId);
    }
});

// M6, revisited. The marketing site is built on four invented places,
// so all four names are reserved -- and three of them are held by the
// sample businesses whose offers that site shows. Blocking a name its
// own holder uses is the thing the reserved list exists to avoid, so
// set_business_handle() and handle_available() read who holds a handle
// before they check the list (20270528090000).
//
// Tested here because checkHandle() takes a string and cannot know who
// is asking.
test("a business keeps a handle it holds, even once that name is reserved", async ({ browser }) => {
    test.setTimeout(120_000);

    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const stamp = Date.now();
    let businessId: string | undefined;

    try {
        const { data: business, error } = await admin()
            .from("businesses")
            .insert({
                name: `E2E Holds Reserved ${stamp}`,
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

        // Give it one of the reserved names, the way the live sample
        // businesses came to hold theirs: before the name was reserved.
        const reserved = "scooptheory";

        // The trigger has already given it one, and
        // business_handles_one_current_idx allows a business only one
        // current handle -- so the trigger's row goes before this one
        // arrives. My first version inserted alongside it, the insert
        // failed on that index, and the test then "proved" the
        // exemption does not work on a business that held nothing.
        await admin().from("business_handles").delete().eq("handle", reserved);
        await admin().from("business_handles").delete().eq("business_id", businessId);

        const { error: gave } = await admin()
            .from("business_handles")
            .insert({ handle: reserved, business_id: businessId, is_current: true });

        expect(gave, "the business holds the reserved handle").toBeNull();

        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto(`/business/setup/${businessId}?step=handle`);
        await expect(page.locator("#handle")).toBeVisible({ timeout: 20_000 });

        // Their own reserved handle reads as theirs, not as refused.
        await page.locator("#handle").fill(reserved);
        await expect(page.getByText(/That link is reserved/)).toHaveCount(0, { timeout: 20_000 });
        await expect(page.getByText("It's yours")).toBeVisible({ timeout: 20_000 });

        // And saving it is allowed.
        await page.getByRole("button", { name: "Carry on" }).click();

        await expect
            .poll(
                async () =>
                    (
                        await admin()
                            .from("business_handles")
                            .select("handle")
                            .eq("business_id", businessId!)
                            .eq("handle", reserved)
                            .maybeSingle()
                    ).data?.handle ?? null,
                { timeout: 30_000 },
            )
            .toBe(reserved);

        // Somebody else still cannot have it.
        const { data: other } = await admin()
            .from("businesses")
            .insert({
                name: `E2E Wants Reserved ${stamp}`,
                category: "Testing",
                approval_status: "pending",
                created_by: state.businessUserId,
            })
            .select("id")
            .single();

        await admin().from("business_members").insert({
            business_id: other!.id,
            user_id: state.businessUserId,
            role: "owner",
        });

        try {
            await page.goto(`/business/setup/${other!.id}?step=handle`);
            await expect(page.locator("#handle")).toBeVisible({ timeout: 20_000 });

            await page.locator("#handle").fill(reserved);
            await expect(page.getByText(/That link is (reserved|taken)/)).toBeVisible({
                timeout: 20_000,
            });
        } finally {
            await admin().from("businesses").delete().eq("id", other!.id);
        }

        await page.close();
    } finally {
        if (businessId) {
            await admin().from("business_handles").delete().eq("business_id", businessId);
            await admin().from("businesses").delete().eq("id", businessId);
        }
    }
});
