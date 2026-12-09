import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// What a QR code opens, and whether that thing is still there.
//
// A code is printed once and then lives in a window for months, so the
// dashboard has to be able to say "this poster is advertising an offer that
// ended on the 3rd, and it has been scanned 14 times since". The scan itself
// never fails — record_qr_scan falls back to the business page — but the
// business is the one who can fix it, and only if they're told.

export type QrTargetKind = "offer" | "card" | "follow" | "review" | "business" | "retired";

export type QrTarget = {
    kind: QrTargetKind;
    // Whether a scan opens what the poster promises.
    live: boolean;
    // The offer title or card name, when there is one.
    name: string | null;
    // Why it isn't live, written for the business.
    problem: string | null;
    // The poster works and opens what it promises, but the plan is
    // holding back what happens next. Not a problem: there is nothing to
    // fix on the poster, and pointing it somewhere else would be worse.
    limited?: string | null;
};

export type QrOffer = {
    title: string;
    approval_status: string;
    expires_at: string;
    paused_at: string | null;
    plan_paused_at: string | null;
} | null;

export type QrStampCardProgram = {
    name: string;
    is_active: boolean;
    closed_at: string | null;
} | null;

export type QrCodeRow = {
    archived_at?: string | null;
    former_target?: string | null;
    follows?: boolean | null;
    reviews?: boolean | null;
    offers?: QrOffer;
    stamp_card_programs?: QrStampCardProgram;
};

// `today` is the date in the UK, passed in so this stays a pure function:
// an offer expiring today is still live, and "today" is not the server's.
// hasPro defaults to true so every caller that has no plan to hand —
// and every poster that is not a card — behaves exactly as before.
export function qrTarget(code: QrCodeRow, today: string, hasPro = true): QrTarget {
    if (code.archived_at) {
        return {
            kind: "retired",
            live: false,
            name: code.former_target ?? null,
            problem: "You retired this code. Anyone scanning the poster still lands on your page.",
        };
    }

    // Nothing to go wrong with this one: it does not depend on an offer
    // running or a card being open, so it is live for as long as the
    // business is.
    if (code.follows) {
        return { kind: "follow", live: true, name: null, problem: null };
    }

    // The same, with one way to be wrong: the link it opens lives on
    // the business's own page and can be cleared from there, and a
    // review poster with nothing behind it lands people somewhere they
    // were not promised.
    if (code.reviews) {
        return {
            kind: "review",
            live: true,
            name: null,
            problem: null,
        };
    }

    const offer = code.offers ?? null;

    if (offer) {
        // The owner's own Pause first, because it is the one they can
        // undo: the offers list is where they switched it off, and
        // saying "paused with your plan" about their own switch would
        // send them to Billing for nothing.
        //
        // The same rule the poster redirect uses: record_qr_scan treats
        // either pause as paused and lands a scan on the business's
        // page (20270520090000). These two have to agree, or the list
        // says a poster is fine while the scan says the offer is off.
        if (offer.paused_at) {
            return { kind: "offer", live: false, name: offer.title, problem: "You paused this offer." };
        }

        if (offer.plan_paused_at) {
            return { kind: "offer", live: false, name: offer.title, problem: "Paused with your plan." };
        }

        if (offer.approval_status !== "approved") {
            return { kind: "offer", live: false, name: offer.title, problem: "Waiting to be reviewed." };
        }

        if (offer.expires_at !== null && offer.expires_at < today) {
            return { kind: "offer", live: false, name: offer.title, problem: "This offer has ended." };
        }

        return { kind: "offer", live: true, name: offer.title, problem: null };
    }

    const program = code.stamp_card_programs ?? null;

    if (program) {
        if (program.closed_at) {
            return {
                kind: "card",
                live: false,
                name: program.name,
                problem: "This card is closed, so nobody new can join it.",
            };
        }

        if (!program.is_active) {
            return { kind: "card", live: false, name: program.name, problem: "This card is turned off." };
        }

        // A scan still opens the card, so the poster is not broken and
        // there is nothing to repoint it at: a printed poster talks
        // about a stamp card, and sending it to an offer instead would
        // make less sense than leaving it. What the plan changes is who
        // can join at the other end
        // (20270120090000_a_card_on_free_takes_no_new_members.sql).
        if (!hasPro) {
            return {
                kind: "card",
                live: true,
                name: program.name,
                problem: null,
                limited:
                    "A scan opens your card and says it isn't taking new members. Everyone already collecting carries on, and new customers can join again as soon as you're back on Pro.",
            };
        }

        return { kind: "card", live: true, name: program.name, problem: null };
    }

    // An offer that was deleted takes its id off the code with it, so a
    // code made for one is indistinguishable from a code made for the
    // business page — except for the title kept when it was deleted.
    if (code.former_target) {
        return {
            kind: "offer",
            live: false,
            name: code.former_target,
            problem: "You deleted this offer, so the poster opens your page instead.",
        };
    }

    return { kind: "business", live: true, name: null, problem: null };
}

// Codes worth telling the business about: the poster is out there, it is
// being scanned, and it isn't opening what it says it does.
export function needsAttention(target: QrTarget, scans: number) {
    return !target.live && scans > 0;
}

export function todayInUk(now = new Date()) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE }).format(now);
}
