"use server";

import { redirect } from "next/navigation";

import { runCardMessages } from "@/lib/card-messages";
import { tellThemAboutTheNewCard, tellThemTheRewardIsReady } from "@/lib/loyalty-handover";
import { tellThemTheRewardWasGiven } from "@/lib/receipts";
import { createClient } from "@/utils/supabase/server";

const knownErrors: Record<string, string> = {
    P0005: "cooldown",
    P0001: "not-ready",
    P0007: "finished",
    P0008: "full",
    "42501": "forbidden",
    P0002: "not-found",
};

// What the stamp or the redemption did, as well as what the card now
// says. A closed card can fill, finish, and hand over the new one in the
// same press (20261226090000_a_closed_card_gets_one_last_lap.sql).
type CardAction = {
    card_full: boolean;
    card_finished: boolean;
    issued_card_id: string | null;
    issued_is_new: boolean;
};

// The whole of a stamp or a hand-over: the RPC that enforces who may
// do it, and the three tellings that follow. Returns what happened
// rather than redirecting, so a dialog can stay open on it.
//
// Both callers go through here. runCardAction() below still redirects,
// because /stamp/<code> is a page; Today's scan dialog reads the same
// result and shows it in place. One body, so a permission check or a
// receipt cannot exist in one path and not the other.
export type CardActionResult =
    | { ok: true; done: "stamp" | "reward"; card: CardAction | null }
    | { ok: false; reason: string };

export async function runCard(
    rpc: "add_loyalty_stamp" | "redeem_loyalty_reward",
    code: string,
): Promise<CardActionResult> {
    const done = rpc === "add_loyalty_stamp" ? "stamp" : "reward";

    const supabase = await createClient();
    const { data, error } = await supabase.rpc(rpc, { requested_code: code });

    if (error) {
        const reason = knownErrors[error.code] ?? "failed";
        // Own-card attempts get their own message.
        return { ok: false, reason: error.message.includes("own card") ? "own-card" : reason };
    }

    const result = (Array.isArray(data) ? data[0] : data) as CardAction | null;

    // The card is theirs either way; this is only the telling.
    if (result?.issued_is_new) {
        await tellThemAboutTheNewCard(result.issued_card_id);
    }

    // The screen says "reward ready" to whoever is holding the phone,
    // which is usually not the person whose card it is -- they are
    // putting their coat on. This is the line they find afterwards.
    if (rpc === "add_loyalty_stamp" && result?.card_full) {
        await tellThemTheRewardIsReady(code);

        // And the email, which the notification above cannot be: a
        // guest card has no account to notify. Scoped to this
        // business so a stamp does not sweep every card on the
        // platform, and safe to fire here as well as in the daily
        // run -- automation_sends has a unique index per card per
        // fill, so the second one finds nothing to do.
        await sendCardMessagesFor(code);
    }

    // And when it is actually handed over, the receipt for it: six
    // visits of stamps turning into the thing they were collecting for
    // (lib/receipts.ts).
    if (rpc === "redeem_loyalty_reward") {
        await tellThemTheRewardWasGiven(code);
    }

    return { ok: true, done, card: result };
}

async function runCardAction(rpc: "add_loyalty_stamp" | "redeem_loyalty_reward", formData: FormData) {
    const code = String(formData.get("code") ?? "");
    const outcome = await runCard(rpc, code);

    if (!outcome.ok) {
        redirect(`/stamp/${code}?error=${outcome.reason}`);
    }

    // The code scanned is still the code to come back to: the page
    // decides what can be done with it now.
    const handed = outcome.card?.issued_card_id ? "&handed=1" : "";
    const finished = outcome.card?.card_finished ? "&finished=1" : "";

    redirect(`/stamp/${code}?done=${outcome.done}${handed}${finished}`);
}

export async function addStamp(formData: FormData) {
    await runCardAction("add_loyalty_stamp", formData);
}

export async function redeemReward(formData: FormData) {
    await runCardAction("redeem_loyalty_reward", formData);
}

// The business behind a card code, so the card messages can be run
// for them alone. Failure is logged and swallowed: the stamp is the
// thing that mattered and it is already saved.
async function sendCardMessagesFor(code: string) {
    try {
        const supabase = await createClient();
        const { data } = await supabase
            .rpc("staff_get_loyalty_card", { requested_code: code })
            .maybeSingle<{ business_id: string }>();

        if (data?.business_id) {
            await runCardMessages({ businessId: data.business_id });
        }
    } catch (error) {
        console.error("Stamp: the reward-ready email did not go", error);
    }
}
