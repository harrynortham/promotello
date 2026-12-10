import type { NotificationType } from "@/lib/notifications";

// The circle at the left of a row in the What's new panel (mockup
// 229), and the five kinds it can be.
//
// 229: "Colour is never the only signal: each kind has its own shape
// or mark." A tick, a logo, a clock, an exclamation, the wordmark's
// dot -- so the five are told apart with the colour off.

export type NotificationMark = "good" | "place" | "ending" | "needs-you" | "promotello";

// Only one kind asks for anything, and only that kind gets a button.
export function asksForSomething(mark: NotificationMark) {
    return mark === "needs-you";
}

const MARKS: Record<NotificationType, NotificationMark> = {
    // A reward is ready, a stamp landed, an offer was used, your
    // first customer came in.
    reward_ready: "good",
    voucher_issued: "good",
    stamp_card_issued: "good",
    voucher_used: "good",
    reward_given: "good",
    first_customer: "good",
    business_approved: "good",
    business_restored: "good",
    offer_approved: "good",
    offer_restored: "good",
    offer_edit_approved: "good",
    // An offer selling out is the offer working, not the offer
    // failing: it reads as good news to the business it happened to.
    offer_fully_claimed: "good",

    // A place you follow, drawn with its own logo in its own colour.
    new_offer_from_followed: "place",
    followed_business_closed: "place",

    // About to end, or running low.
    offer_expiring: "ending",
    voucher_expiring: "ending",
    offer_low_stock: "ending",
    plan_ending: "ending",
    offers_paused: "ending",

    // Something to put right, and the only kind with a button. The
    // four refusals are here rather than under a sadder mark because
    // each one has a next step the owner can take.
    payment_failed: "needs-you",
    trial_card_missing: "needs-you",
    poster_pointing_nowhere: "needs-you",
    business_rejected: "needs-you",
    offer_rejected: "needs-you",
    offer_edit_rejected: "needs-you",
    business_suspended: "needs-you",
    offer_suspended: "needs-you",

    // Us, talking to an admin.
    admin_queue: "promotello",
};

// A type nothing here knows about still draws: the row is the thing
// somebody is waiting for, and a new kind of notification should
// never be the reason one goes missing.
export function markFor(type: string | null | undefined): NotificationMark {
    return (type && MARKS[type as NotificationType]) || "promotello";
}
