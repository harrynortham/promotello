"use server";

import { runCard } from "@/app/stamp/[code]/actions";
import { tellThemTheVoucherWasUsed } from "@/lib/receipts";
import { createClient } from "@/utils/supabase/server";

// Looking a code up from Today, and acting on what it turns out to be.
//
// Every one of these goes through the RPC the existing pages already
// use -- staff_get_redemption, staff_get_stamp_card,
// mark_redemption_used, add_stamp, redeem_stamp_card_reward --
// which is where the membership checks live. Nothing here decides who
// may do anything; it asks, and reports the answer in a shape a dialog
// can draw.

export type FoundOffer = {
    kind: "offer";
    redemptionId: string;
    code: string;
    title: string;
    terms: string | null;
    customerName: string | null;
    claimedAt: string | null;
    usedAt: string | null;
    expiresAt: string | null;
};

export type FoundCard = {
    kind: "card";
    code: string;
    reward: string;
    stamps: number;
    stampsRequired: number;
    customerName: string | null;
    full: boolean;
    finished: boolean;
    ownCard: boolean;
    // When the last stamp went on. The guard in add_stamp_to_card()
    // refuses another within ten minutes of it, so the screen can say
    // so before anybody presses a button that will fail (M3).
    lastStampedAt: string | null;
};

export type LookUp =
    | FoundOffer
    | FoundCard
    // Both matched, which the two code formats allow: they are the
    // same ten hex characters from the same generator, so nothing in
    // the code says which was meant. Staff are asked rather than
    // guessed at.
    | { kind: "both"; offer: FoundOffer; card: FoundCard }
    | { kind: "not-found"; code: string }
    | { kind: "wrong-place"; code: string };

const first = <T,>(rows: unknown): T | null =>
    (Array.isArray(rows) ? (rows[0] as T) : (rows as T)) ?? null;

type RedemptionRow = {
    redemption_id: string;
    redemption_code: string;
    business_id: string;
    offer_title: string;
    offer_terms: string | null;
    customer_name: string | null;
    redeemed_at: string | null;
    used_at: string | null;
    offer_expires_at: string | null;
};

type CardRow = {
    card_code: string;
    business_id: string;
    reward: string;
    stamps: number;
    stamps_required: number;
    customer_name: string | null;
    card_finished: boolean;
    is_own_card: boolean;
    last_stamped_at: string | null;
};

export async function lookUpScannedCode(
    businessId: string,
    code: string,
    kind: "redeem" | "stamp" | "either",
): Promise<LookUp> {
    const clean = code.replace(/\s+/g, "").toUpperCase();
    const supabase = await createClient();

    // A link said which it is, so only that one is asked. A typed code
    // cannot say, so both are.
    const asOffer =
        kind === "stamp"
            ? null
            : first<RedemptionRow>(
                  (await supabase.rpc("staff_get_redemption", { requested_code: clean })).data,
              );

    const asCard =
        kind === "redeem"
            ? null
            : first<CardRow>(
                  (await supabase.rpc("staff_get_stamp_card", { requested_code: clean })).data,
              );

    // Somebody else's code. The RPC hands it over because staff of that
    // business may read it; this business may not act on it, and
    // saying "not found" would send them hunting for a typo that is
    // not there.
    const offerElsewhere = asOffer && asOffer.business_id !== businessId;
    const cardElsewhere = asCard && asCard.business_id !== businessId;

    const offer = asOffer && !offerElsewhere ? toOffer(asOffer) : null;
    const card = asCard && !cardElsewhere ? toCard(asCard) : null;

    if (offer && card) return { kind: "both", offer, card };
    if (offer) return offer;
    if (card) return card;
    if (offerElsewhere || cardElsewhere) return { kind: "wrong-place", code: clean };

    return { kind: "not-found", code: clean };
}

function toOffer(row: RedemptionRow): FoundOffer {
    return {
        kind: "offer",
        redemptionId: row.redemption_id,
        code: row.redemption_code,
        title: row.offer_title,
        terms: row.offer_terms,
        customerName: row.customer_name,
        claimedAt: row.redeemed_at,
        usedAt: row.used_at,
        expiresAt: row.offer_expires_at,
    };
}

function toCard(row: CardRow): FoundCard {
    return {
        kind: "card",
        code: row.card_code,
        reward: row.reward,
        stamps: row.stamps,
        stampsRequired: row.stamps_required,
        customerName: row.customer_name,
        full: row.stamps >= row.stamps_required,
        finished: row.card_finished,
        ownCard: row.is_own_card,
        lastStampedAt: row.last_stamped_at,
    };
}

// Marking a voucher used, through the same RPC and the same receipt as
// the Redemptions page.
export async function markScannedVoucherUsed(redemptionId: string) {
    const supabase = await createClient();
    const { error } = await supabase.rpc("mark_redemption_used", {
        requested_redemption_id: redemptionId,
    });

    if (error) {
        return { ok: false as const, reason: error.message };
    }

    await tellThemTheVoucherWasUsed(redemptionId);

    return { ok: true as const };
}

// And a stamp, or the reward, through the body /stamp/<code> uses.
export async function addScannedStamp(code: string) {
    return runCard("add_stamp", code);
}

export async function giveScannedReward(code: string) {
    return runCard("redeem_stamp_card_reward", code);
}
