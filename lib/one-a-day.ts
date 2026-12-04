import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// One message a day from any business.
//
// Six of the eight are nudges: us asking somebody to come in. Getting
// two in a morning from the same place is how a business goes from
// "worth hearing from" to "unsubscribe", so a person hears one nudge
// from one business per day and the rest wait.
//
// The two service messages are not in this at all. A stamp card
// welcome and a reward-ready are about something the customer already
// has, they are expected, and holding one back to protect somebody
// from a second email would be holding back the email they are
// waiting for.
//
// Europe/London, not UTC: a nudge sent at ten past midnight British
// Summer Time is the same day to the person reading it, whatever the
// server thinks.

export function londonDay(at: Date | string) {
    const when = typeof at === "string" ? new Date(at) : at;

    // en-CA gives YYYY-MM-DD, which sorts and compares as a string.
    return when.toLocaleDateString("en-CA", { timeZone: DEFAULT_TIME_ZONE });
}

export type Nudge<T> = {
    // Who it is for. One person at one business is the unit.
    recipient: string;
    businessId: string;
    // A voucher goes first when two are due: it is the one with
    // something in it for them.
    hasReward: boolean;
    // Is it still worth sending? Asked again when a held one comes
    // back round, because "nearly there" stops being true the moment
    // they come in and fill the card.
    stillTrue: boolean;
    payload: T;
};

export type Decision<T> = {
    send: Nudge<T>[];
    // Kept for tomorrow.
    hold: Nudge<T>[];
    // No longer true, so never sent.
    drop: Nudge<T>[];
};

export function oneADay<T>(
    candidates: Nudge<T>[],
    // business id + recipient of everything already sent to them
    // today, so a second run in the same day does not undo the first.
    alreadySentToday: Set<string>,
): Decision<T> {
    const send: Nudge<T>[] = [];
    const hold: Nudge<T>[] = [];
    const drop: Nudge<T>[] = [];

    // Something held from yesterday that is not true any more is not
    // sent late, it is dropped. A week-old "one more stamp" to
    // somebody who finished the card on Tuesday is worse than silence.
    const live = candidates.filter((one) => {
        if (one.stillTrue) return true;
        drop.push(one);
        return false;
    });

    // The one with a reward wins the day. Beyond that the order they
    // came in, which is the order the queries return them.
    const queue = [...live].sort((a, b) => Number(b.hasReward) - Number(a.hasReward));

    const spoken = new Set(alreadySentToday);

    for (const one of queue) {
        const seat = `${one.businessId}:${one.recipient}`;

        if (spoken.has(seat)) {
            hold.push(one);
            continue;
        }

        spoken.add(seat);
        send.push(one);
    }

    return { send, hold, drop };
}
