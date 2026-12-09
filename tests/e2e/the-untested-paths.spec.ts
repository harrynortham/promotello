import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH, TEST_PASSWORD } from "../global-setup";

// The brief's "Not yet tested, so test after the fixes" list, which was
// three journeys nothing covered:
//
//   a full card handed over, and the counts that follow
//   an offer passing its end date, from all three sides
//   an offer deleted, and what happens to what pointed at it
//
// Each one ends somewhere a customer or a member of staff is standing,
// which is why they are worth having.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

test("a full card is handed over, and the reward is counted once", async () => {
    const { businessId, customerUserId } = state();
    const db = admin();

    // A card of its own, filled to the last stamp.
    const { data: program, error: madeCard } = await db
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E Handover ${Date.now()}`,
            stamps_required: 4,
            reward: "A free coffee",
            is_active: false,
        })
        .select("id, stamps_required, reward")
        .single();

    if (madeCard) throw new Error(`card: ${madeCard.message}`);

    const { data: card, error: madeHolder } = await db
        .from("stamp_cards")
        .insert({
            program_id: program!.id,
            user_id: customerUserId,
            stamps: program!.stamps_required,
        })
        .select("id, card_code, stamps")
        .single();

    if (madeHolder) throw new Error(`holder: ${madeHolder.message}`);

    try {
        expect(card!.stamps, "it starts full").toBe(4);

        // A handover is a stamp_card_events row with kind 'reward',
        // not a rewards table -- that is what "rewards handed over"
        // counts (20270426090000).
        const rewards = () =>
            db
                .from("stamp_card_events")
                .select("id", { count: "exact", head: true })
                .eq("card_id", card!.id)
                .eq("kind", "reward")
                .is("taken_back_at", null);

        const before = await rewards();

        // Handed over by somebody who may: the owner, through the same
        // RPC the scanner calls.
        const asOwner = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        );

        const { error: signIn } = await asOwner.auth.signInWithPassword({
            email: state().businessEmail,
            password: TEST_PASSWORD,
        });
        expect(signIn, "the owner signed in").toBeNull();

        const { error: given } = await asOwner.rpc("redeem_stamp_card_reward", {
            requested_code: card!.card_code,
        });
        expect(given, "the reward was handed over").toBeNull();

        // Counted once.
        const after = await rewards();

        expect((after.count ?? 0) - (before.count ?? 0), "one reward recorded").toBe(1);

        // And a second handover does not count twice.
        await asOwner.rpc("redeem_stamp_card_reward", { requested_code: card!.card_code });

        const again = await rewards();

        expect(again.count ?? 0, "still one").toBe(after.count ?? 0);

        // The customer's card starts again rather than sitting full,
        // which is what an open card does.
        const { data: now } = await db
            .from("stamp_cards")
            .select("stamps")
            .eq("id", card!.id)
            .single();

        expect(now!.stamps, "the card is not left full").toBeLessThan(4);
    } finally {
        await db.from("stamp_cards").delete().eq("id", card!.id);
        await db.from("stamp_card_programs").delete().eq("id", program!.id);
    }
});

test("an offer past its end date is gone from all three sides", async ({ browser }) => {
    const { businessId } = state();
    const db = admin();

    const { data: offer, error } = await db
        .from("offers")
        .insert({
            business_id: businessId,
            title: "E2E Ends Today",
            discount: "Free biscuit",
            description: "Here until it isn't.",
            terms: "Once per customer.",
            kind: "freebie",
            kind_item: "biscuit",
            availability: "Any time",
            approval_status: "approved",
            expires_at: "2030-12-31",
        })
        .select("id, slug")
        .single();

    if (error) throw new Error(`offer: ${error.message}`);

    // A poster pointing at it, so the scan can be checked too.
    const { data: code } = await db
        .from("qr_codes")
        .insert({
            business_id: businessId,
            label: `E2E ends ${Date.now()}`,
            offer_id: offer!.id,
        })
        .select("id, code")
        .single();

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        // While it runs: the customer can see it.
        await page.goto(`/offers/${offer!.slug}`);
        await expect(page.getByText("Free biscuit").first()).toBeVisible({ timeout: 20_000 });

        // Past its date.
        await db.from("offers").update({ expires_at: "2020-01-01" }).eq("id", offer!.id);

        // The customer's side says so rather than pretending.
        await page.goto(`/offers/${offer!.slug}`);
        await expect(page.getByText(/Expired|has ended|ended/i).first()).toBeVisible({
            timeout: 20_000,
        });
        await expect(page.getByRole("button", { name: /^Claim/i })).toHaveCount(0);

        // The poster lands on the business page with a reason, not on a
        // dead end (H3).
        const scan = await page.request.get(`/q/${code!.code}`, { maxRedirects: 0 });
        expect(scan.headers()["location"] ?? "").toContain(`/businesses/${businessId}`);
        expect(scan.headers()["location"] ?? "").toContain("ended=offer");

        // And the business sees it under Ended rather than Live (M13).
        const owner = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await owner.goto(`/business/${businessId}/offers`);
        await expect(owner.getByRole("button", { name: /^Ended \(/ })).toBeVisible({
            timeout: 20_000,
        });

        await owner.getByRole("button", { name: /^Live \(/ }).click();
        await expect(owner.getByText("E2E Ends Today")).toHaveCount(0);

        await owner.close();
    } finally {
        await db.from("qr_codes").delete().eq("id", code!.id);
        await db.from("offers").delete().eq("id", offer!.id);
        await page.close();
    }
});

test("a deleted offer leaves its voucher and its poster somewhere", async ({ browser }) => {
    const { businessId, customerUserId } = state();
    const db = admin();

    const { data: offer, error } = await db
        .from("offers")
        .insert({
            business_id: businessId,
            title: "E2E Deleted Offer",
            discount: "Free scone",
            description: "Here until it is deleted.",
            terms: "Once per customer.",
            kind: "freebie",
            kind_item: "scone",
            availability: "Any time",
            approval_status: "approved",
        })
        .select("id, slug")
        .single();

    if (error) throw new Error(`offer: ${error.message}`);

    // Somebody holding a voucher for it, and a poster pointing at it.
    const { data: claim } = await db
        .from("offer_redemptions")
        .insert({ offer_id: offer!.id, user_id: customerUserId })
        .select("id, redemption_code")
        .single();

    const { data: code } = await db
        .from("qr_codes")
        .insert({
            business_id: businessId,
            label: `E2E deleted ${Date.now()}`,
            offer_id: offer!.id,
        })
        .select("id, code")
        .single();

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await db.from("offers").delete().eq("id", offer!.id);

        // The poster still lands on the business's page. former_target
        // keeps the title behind so the code resolves at all (H3).
        const scan = await page.request.get(`/q/${code!.code}`, { maxRedirects: 0 });
        const to = scan.headers()["location"] ?? "";

        expect(to, "the sheet in the window still goes somewhere").toContain(
            `/businesses/${businessId}`,
        );
        expect(to, "and not to the dead end").not.toContain("/q/unavailable");

        // The voucher went with the offer rather than pointing at
        // nothing: offer_redemptions cascades.
        const { data: left } = await db
            .from("offer_redemptions")
            .select("id")
            .eq("id", claim!.id)
            .maybeSingle();

        expect(left, "the voucher did not outlive the offer").toBeNull();

        // So the customer's own list does not show a voucher for an
        // offer that no longer exists.
        await page.goto("/dashboard/offers");
        await expect(page.getByText("E2E Deleted Offer")).toHaveCount(0, { timeout: 20_000 });

        // And the offers list does not list it either.
        const owner = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await owner.goto(`/business/${businessId}/offers`);
        await expect(owner.getByText("E2E Deleted Offer")).toHaveCount(0, { timeout: 20_000 });

        await owner.close();
    } finally {
        await db.from("qr_codes").delete().eq("id", code!.id);
        await db.from("offers").delete().eq("id", offer!.id);
        await page.close();
    }
});
