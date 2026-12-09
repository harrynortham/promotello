import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH, TEST_PASSWORD } from "../global-setup";
import { enterSignInCode } from "../sign-in";

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

test.use({ storageState: CUSTOMER_AUTH });

test("signed-in customer can claim an approved offer", async ({ page }) => {
    const { claimOfferSlug } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    await page.goto(`/offers/${claimOfferSlug}`);

    // The grab button is visible for authenticated users who haven't grabbed yet.
    const claimButton = page.getByRole("button", { name: "Grab it", exact: true });
    await expect(claimButton).toBeVisible({ timeout: 10_000 });

    await claimButton.click();

    // After a successful claim the redemption code card replaces the button.
    await expect(page.getByText("Show it when you pay")).toBeVisible({ timeout: 10_000 });

    // The code should be a non-empty monospace string.
    const codeEl = page.locator(".font-mono").first();
    const code = (await codeEl.textContent())?.trim() ?? "";
    expect(code.length).toBeGreaterThan(0);

    // "See it in your offers" opens that one, not the list of them.
    await page.getByRole("link", { name: "See it in your offers" }).click();
    await page.waitForURL(/\/dashboard\/offers\/[0-9a-f-]{36}$/, { timeout: 20_000 });
    await expect(page.getByText(code).first()).toBeVisible({ timeout: 15_000 });

    // And what the offer actually covers, which the title only names.
    // .first() on both: the offer page it came from is still mounted,
    // hidden, and since the restyle that page has a "What you get"
    // heading of its own (mockups 203 to 205).
    await expect(page.getByText("What you get").first()).toBeVisible();
    await expect(page.getByText("A test offer for the claim flow.").first()).toBeVisible();
});

test.describe("signed out", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    // "Grab it" is one thing asked for, not two. It used
    // to return them to the page with the button to press again.
    test("logging in from an offer claims it, and lands on the voucher", async ({ page }) => {
        const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        // The test above claims this offer, so start from unclaimed: this
        // one is about the claim that finishes itself.
        const { data: offer } = await admin()
            .from("offers")
            .select("id")
            .eq("slug", state.claimOfferSlug)
            .single();
        await admin()
            .from("offer_redemptions")
            .delete()
            .eq("offer_id", offer!.id)
            .eq("user_id", state.customerUserId);

        await page.goto(`/offers/${state.claimOfferSlug}`);
        await page.getByRole("link", { name: "Grab it", exact: true }).click();

        await enterSignInCode(page, state.customerEmail);

        await page.waitForURL(`**/offers/${state.claimOfferSlug}`, { timeout: 20_000 });

        // No second press, and nothing left to press.
        await expect(page.getByText("Show it when you pay")).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole("button", { name: "Grab it", exact: true })).toHaveCount(0);

        const { data: claimed } = await admin()
            .from("offer_redemptions")
            .select("id")
            .eq("offer_id", offer!.id)
            .eq("user_id", state.customerUserId)
            .maybeSingle();
        expect(claimed, "the voucher is theirs").not.toBeNull();
    });
});

// The one ask worth making on this page: somebody who has just claimed
// something from a business is the likeliest person there is to want to
// hear when it posts another. Asked once, in the voucher itself, and
// never in front of the claim.
test("a fresh voucher asks whether to follow, and only then", async ({ page }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: offer } = await client
        .from("offers")
        .insert({
            business_id: state.businessId,
            created_by: state.businessUserId,
            slug: `e2e-follow-ask-${Date.now()}`,
            title: "E2E Follow Ask Offer",
            category: "Testing",
            discount: "15% off",
            description: "A test offer for the follow prompt.",
            availability: "Any time",
            expires_at: "2030-12-31",
            terms: "For automated tests only.",
            approval_status: "approved",
        })
        .select("id, slug")
        .single();

    await client.from("business_followers").delete().eq("business_id", state.businessId).eq("user_id", state.customerUserId);

    try {
        await page.goto(`/offers/${offer!.slug}`, { timeout: 120_000 });

        // Nothing is asked before the claim: the page has one job.
        await expect(page.getByText(/Want to know when/)).toHaveCount(0);

        await page.getByRole("button", { name: "Grab it", exact: true }).click({ timeout: 60_000 });
        await expect(page.getByText("Show it when you pay")).toBeVisible({ timeout: 60_000 });

        // And now, in the voucher, once.
        const ask = page.getByText(/Want to know when .* posts another\?/);
        await expect(ask).toBeVisible();

        // The business block further down has a Follow button of its
        // own; this is the one inside the voucher.
        await ask.locator("..").getByRole("button", { name: "Follow" }).click();

        await expect
            .poll(async () => {
                const { count } = await client
                    .from("business_followers")
                    .select("user_id", { count: "exact", head: true })
                    .eq("business_id", state.businessId)
                    .eq("user_id", state.customerUserId);

                return count ?? 0;
            }, { timeout: 30_000 })
            .toBe(1);

        // Asked once: a reload finds them following, so it is not asked
        // again on top of the voucher they already have.
        await page.reload();
        await expect(page.getByText("Show it when you pay")).toBeVisible({ timeout: 60_000 });
        await expect(page.getByText(/Want to know when/)).toHaveCount(0);
    } finally {
        await client.from("business_followers").delete().eq("business_id", state.businessId).eq("user_id", state.customerUserId);
        await client.from("offers").delete().eq("id", offer!.id);
    }
});

// M7. Signed in as the owner, claiming your own offer and marking it
// used counted in "people grabbed an offer" and in Billing's
// "Promotello sent 1 person through your door" -- the figure the "if we
// sent you nobody, tell me" promise rests on. One person testing their
// own page moved it.
//
// Refused now, the same way add_stamp_to_card() already refused your
// own card.
test.describe("your own shop's offer", () => {
    test.use({ storageState: BUSINESS_AUTH });

    test("is not yours to claim, and does not offer the button", async ({ page }) => {
        const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        const admin = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
        );

        const { data: offer, error } = await admin
            .from("offers")
            .insert({
                business_id: businessId,
                title: "M7 own offer",
                discount: "Free coffee",
                description: "Yours to run, not to claim.",
                terms: "Once per customer.",
                kind: "freebie",
                kind_item: "coffee",
                availability: "Any time",
                approval_status: "approved",
            })
            .select("id, slug")
            .single();

        if (error) throw new Error(`offer: ${error.message}`);

        try {
            await page.goto(`/offers/${offer!.slug}`);

            // Told why, with somewhere useful to go.
            // The restyle's words: "claim" is gone from this page
            // (docs/VOICE.md, mockups 203 to 205).
            await expect(page.getByText(/This is your offer\./)).toBeVisible({
                timeout: 20_000,
            });
            await expect(page.getByRole("link", { name: "Manage your offers" })).toBeVisible();

            // And no button that would fail.
            await expect(page.getByRole("button", { name: /Grab/i })).toHaveCount(0);

            // The rule itself, not just the screen: nothing was written.
            const { count } = await admin
                .from("offer_redemptions")
                .select("id", { count: "exact", head: true })
                .eq("offer_id", offer!.id);

            expect(count ?? 0, "no claim exists").toBe(0);
        } finally {
            await admin.from("offers").delete().eq("id", offer!.id);
        }
    });
});

// And the rule itself, not the screen: redeem_offer() called as the
// owner, which is what a determined person with the network tab would
// do.
test("the database refuses an owner's claim, not just the button", async () => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    const { data: offer, error } = await admin
        .from("offers")
        .insert({
            business_id: state.businessId,
            title: "M7 own offer, direct",
            discount: "Free coffee",
            description: "Yours to run, not to claim.",
            terms: "Once per customer.",
            kind: "freebie",
            kind_item: "coffee",
            availability: "Any time",
            approval_status: "approved",
        })
        .select("id")
        .single();

    if (error) throw new Error(`offer: ${error.message}`);

    try {
        // Signed in as the owner, through the ordinary client.
        const asOwner = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        );

        const { error: signIn } = await asOwner.auth.signInWithPassword({
            email: state.businessEmail,
            password: TEST_PASSWORD,
        });

        expect(signIn, "the owner could sign in").toBeNull();

        const { error: refused } = await asOwner.rpc("redeem_offer", {
            requested_offer_id: offer!.id,
        });

        expect(refused, "the claim was refused").not.toBeNull();
        expect(refused!.message).toMatch(/your own business/i);

        const { count } = await admin
            .from("offer_redemptions")
            .select("id", { count: "exact", head: true })
            .eq("offer_id", offer!.id);

        expect(count ?? 0, "nothing was written").toBe(0);
    } finally {
        await admin.from("offers").delete().eq("id", offer!.id);
    }
});

// M9. Under a real shop's offer, "More food & drink near Bristol"
// listed Scoop Theory, Tidewater Taproom and Forno Rosso -- places
// that do not exist, with offers nobody can claim, badged Example, in
// the one part of the page meant to send somebody somewhere.
test("a real offer's page does not recommend invented ones", async ({ page }) => {
    const { claimOfferSlug } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    // The seeded offer has no category, so the page draws no "more
    // like this" at all and would pass this test without the fix. It
    // borrows a sample business's category for the duration, which is
    // exactly the collision the bug needs: a real offer sitting in a
    // group the invented places are in.
    const { data: sample } = await admin
        .from("businesses")
        .select("category_id")
        .eq("is_sample", true)
        .not("category_id", "is", null)
        .limit(1)
        .single();

    const { data: before } = await admin
        .from("offers")
        .select("id, category_id")
        .eq("slug", claimOfferSlug)
        .single();

    await admin
        .from("offers")
        .update({ category_id: sample!.category_id })
        .eq("id", before!.id);

    try {
        await page.goto(`/offers/${claimOfferSlug}`);
        await expect(page.getByText("A test offer for the claim flow.").first()).toBeVisible({
            timeout: 20_000,
        });

        // There is something to recommend, or this proves nothing.
        await expect(page.getByText(/^More /).first()).toBeVisible({ timeout: 20_000 });

        // And none of it is invented.
        for (const invented of ["Scoop Theory", "Tidewater Taproom", "Forno Rosso"]) {
            await expect(page.getByText(invented), invented).toHaveCount(0);
        }

        // Nor badged as an example.
        await expect(page.getByText("Example", { exact: true })).toHaveCount(0);
    } finally {
        await admin
            .from("offers")
            .update({ category_id: before!.category_id })
            .eq("id", before!.id);
    }
});
