import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";

import { CUSTOMER_AUTH, STATE_PATH } from "../global-setup";
import { closeOpenCards } from "../stamp-card-helpers";

// A wallet with one card in it needs no sorting. This is what it does
// once somebody has a dozen: three groups, each in the order they would
// look for a card in, and a screenful at a time.

function state() {
    return JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
}

function admin() {
    return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
}

type Seed = {
    stamps: number;
    required: number;
    // Only one card can be on offer at a business, so every other one
    // here is a card it is seeing out.
    open?: boolean;
    finished?: boolean;
    stampedAt?: string;
};

async function fillWallet(client: SupabaseClient, businessId: string, userId: string, seeds: Seed[]) {
    const { data: onOffer } = await client
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);
    for (const row of onOffer ?? []) {
        await client.from("stamp_card_programs").update({ closed_at: new Date().toISOString() }).eq("id", row.id);
    }

    const made: string[] = [];

    for (const [index, seed] of seeds.entries()) {
        // One open card per business, and every spec shares one.
        // See tests/stamp-card-helpers.ts.
        await closeOpenCards(client, businessId);
        const { data: program, error } = await client
            .from("stamp_card_programs")
            .insert({
                business_id: businessId,
                name: `E2E Wallet ${index} ${Date.now()}`,
                stamps_required: seed.required,
                reward: "a free coffee",
                is_active: true,
                closed_at: seed.open ? null : new Date().toISOString(),
            })
            .select("id")
            .single();
        expect(error).toBeNull();
        made.push(program!.id);

        // Checked, because an unchecked seed turns a one-line
        // failure into a four-minute timeout on a page that was
        // never going to have anything on it.
        const { error: cardError } = await client.from("stamp_cards").insert({
            program_id: program!.id,
            user_id: userId,
            stamps: seed.stamps,
            last_stamped_at: seed.stampedAt ?? null,
            finished_at: seed.finished ? "2026-10-01T10:00:00Z" : null,
            rewards_redeemed: seed.finished ? 1 : 0,
        });
        expect(cardError, `seeding a card for programme ${index}`).toBeNull();
    }

    return made;
}

test("the wallet is one list: rewards first, then closest, then done with", async ({ browser }) => {
    test.setTimeout(240_000);
    const { businessId, customerUserId } = state();
    const client = admin();

    const made = await fillWallet(client, businessId, customerUserId, [
        { stamps: 8, required: 8, stampedAt: "2026-11-10T10:00:00Z" },
        { stamps: 4, required: 4, open: true, stampedAt: "2026-11-12T10:00:00Z" },
        { stamps: 7, required: 8, stampedAt: "2026-11-11T10:00:00Z" },
        { stamps: 2, required: 10 },
        { stamps: 0, required: 5, finished: true },
    ]);

    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await customer.goto("/dashboard/stamp-cards");
        await expect(customer.getByRole("img", { name: "4 of 4 stamps collected" })).toBeVisible({ timeout: 60_000 });

        // Full cards first, the one they were last stamped on at the
        // top of them; then the card closest to a reward; and the one
        // they can no longer collect on at the end.
        expect(await customer.locator("article:visible").getByRole("img", { name: /stamps collected/ }).evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute("aria-label")),
        // Mockup 76 lists what is on the go: full ones first, then
        // nearest to full. A finished card is not on the go, and
        // lives behind "Look at the ones you've finished" instead --
        // this used to be one list with the done ones at the end.
        )).toEqual([
            "4 of 4 stamps collected",
            "8 of 8 stamps collected",
            "7 of 8 stamps collected",
            "2 of 10 stamps collected",
        ]);

        await expect(
            customer.getByRole("link", { name: /Look at the ones you.ve finished/ }),
        ).toBeVisible();

        // Mockup 76 draws no filters: the full ones are simply at
        // the top, which the order above already proves. /ready and
        // /collecting had nothing of their own left to show, so they
        // land back on the list.
        await customer.goto("/dashboard/stamp-cards/ready");
        await customer.waitForURL(/\/dashboard\/stamp-cards$/, { timeout: 60_000 });

        await customer.goto("/dashboard/stamp-cards/collecting");
        await customer.waitForURL(/\/dashboard\/stamp-cards$/, { timeout: 60_000 });
    } finally {
        for (const id of made) await client.from("stamp_card_programs").delete().eq("id", id);
    }
});

test("a long wallet comes a screenful at a time", async ({ browser }) => {
    test.setTimeout(240_000);
    const { businessId, customerUserId } = state();
    const client = admin();

    // Ten cards: more than one screenful of them.
    const made = await fillWallet(
        client,
        businessId,
        customerUserId,
        Array.from({ length: 10 }, (_, index) => ({ stamps: index, required: 12 })),
    );

    const customer = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    try {
        await customer.goto("/dashboard/stamp-cards");
        await expect(customer.getByText("Showing 8 of 10 cards")).toBeVisible({ timeout: 60_000 });
        await expect(customer.locator("article:visible")).toHaveCount(8);

        // Fullest first, so the card worth getting out is on top.
        const first = await customer
            .locator("article:visible")
            .getByRole("img", { name: /stamps collected/ })
            .first()
            .getAttribute("aria-label");
        expect(first).toBe("9 of 12 stamps collected");

        await customer.getByRole("link", { name: /Show more cards/ }).click();
        await expect(customer.getByText("Showing 10 of 10 cards")).toBeVisible({ timeout: 30_000 });
        await expect(customer.locator("article:visible")).toHaveCount(10);
        await expect(customer.getByRole("link", { name: /Show more cards/ })).toHaveCount(0);
    } finally {
        for (const id of made) await client.from("stamp_card_programs").delete().eq("id", id);
    }
});
