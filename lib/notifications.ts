// What a notification says.
//
// The only place a notification's words are written, the way
// lib/offer-kinds.ts is the only place an offer's headline is built.
// Each builder returns the row's contents; lib/notify.ts puts them in
// the table and decides who gets them.
//
// The words are stored as written rather than rebuilt from the type on
// every read, so a notification about "Free pastry" still says that
// after the offer is renamed or deleted. That is why these are plain
// functions over plain values: nothing here reads the database.
//
// Copy follows the email that already goes out for the same event —
// plain British English, the business or the offer named, no exclamation
// marks, and no place names (docs/MULTI-CITY.md).
//
// Imports nothing from Next.js or Supabase, so it unit tests on its own
// (tests/unit/notifications.test.ts).

import { DIRECTORY_ENABLED } from "@/lib/features";
import { declineSummary, type ReviewAction, type ReviewOf } from "@/lib/review-reasons";

export type NotificationType =
    | "business_approved"
    | "business_rejected"
    | "business_suspended"
    | "business_restored"
    | "offer_approved"
    | "offer_rejected"
    | "offer_suspended"
    | "offer_restored"
    | "offer_edit_approved"
    | "offer_edit_rejected"
    | "offer_fully_claimed"
    | "offer_low_stock"
    | "new_offer_from_followed"
    | "voucher_issued"
    | "loyalty_card_issued"
    | "offers_paused"
    | "offer_expiring"
    | "payment_failed"
    | "poster_pointing_nowhere"
    | "reward_ready"
    | "voucher_expiring"
    | "followed_business_closed"
    | "first_customer"
    | "admin_queue"
    | "plan_ending"
    | "trial_card_missing"
    | "voucher_used"
    | "reward_given";

export type NotificationContent = {
    type: NotificationType;
    title: string;
    body?: string;
    // Somewhere in this app. The table refuses anything else.
    href?: string;
    // Which of their businesses this is about. Context, never access.
    businessId?: string;
    // The same event must not tell somebody twice.
    dedupeKey?: string;
};

type Business = { id: string; name: string };
type Offer = { id: string; title: string; slug: string; businessId: string };

// Why it wasn't approved, as the review function wrote it down.
export type Review = { reason?: string | null; note?: string | null };

// A decline used to say "we've emailed you why", which was a promise the
// email did not keep: it listed what the reason might have been. So the
// reason itself goes in the body, and the list stands on its own.
function whyNot(of: ReviewOf, action: ReviewAction, review: Review | undefined, fallback: string) {
    return declineSummary(of, action, review?.reason, review?.note) ?? fallback;
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

// `hasOffer` is passed in rather than looked up, because nothing in
// this file reads the database. A business approved alongside its first
// offer was told to add one: two notifications a minute apart, the
// second contradicting the first. Where there is already an offer the
// next thing worth doing is a poster, so it says that instead.
export function businessApproved(business: Business, hasOffer = false): NotificationContent {
    return {
        type: "business_approved",
        title: `${business.name} is live on Promotello`,
        body: hasOffer
            ? "Customers can find your page now. Put a QR poster in your window so passers-by can scan it."
            : "Customers can find your page now. Add an offer to give them a reason to come in.",
        href: `/business/${business.id}`,
        businessId: business.id,
        dedupeKey: `business:${business.id}:approved`,
    };
}

export function businessRejected(business: Business, review?: Review): NotificationContent {
    return {
        type: "business_rejected",
        title: `We couldn't approve ${business.name} yet`,
        body: whyNot(
            "business",
            "rejected",
            review,
            "Reply to the email we've sent and we'll tell you what's needed.",
        ),
        // The overview says the same thing, with what to change and a
        // way to reach us. Sending them to a contact form instead made
        // asking us the only thing they could do.
        href: `/business/${business.id}`,
        businessId: business.id,
        dedupeKey: `business:${business.id}:rejected`,
    };
}

export function offerApproved(offer: Offer): NotificationContent {
    return {
        type: "offer_approved",
        title: `“${offer.title}” is live`,
        body: "Customers can claim it now, and your followers are hearing about it.",
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer:${offer.id}:approved`,
    };
}

export function offerRejected(offer: Offer, review?: Review): NotificationContent {
    return {
        type: "offer_rejected",
        title: `“${offer.title}” wasn't approved`,
        body: whyNot(
            "offer",
            "rejected",
            review,
            "We've emailed you why. Change it and send it back whenever you're ready.",
        ),
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer:${offer.id}:rejected`,
    };
}

// Taken down after it was live, and put back.
//
// Both are keyed on the moment rather than on the thing, because a
// business can be suspended and restored more than once and must hear
// about each one — a key of "business:{id}:suspended" would silence
// every suspension after the first.
export function businessSuspended(business: Business, at: string, review?: Review): NotificationContent {
    return {
        type: "business_suspended",
        title: `${business.name} is off Promotello for now`,
        body: whyNot(
            "business",
            "suspended",
            review,
            "We've emailed you why. Nothing is deleted — reply to that email and we'll sort it out.",
        ),
        href: `/business/${business.id}`,
        businessId: business.id,
        dedupeKey: `business:${business.id}:suspended:${at}`,
    };
}

export function businessRestored(business: Business, at: string): NotificationContent {
    return {
        type: "business_restored",
        title: `${business.name} is back on Promotello`,
        body: "Customers can find you again, and every offer that was live before is back with it.",
        href: `/business/${business.id}`,
        businessId: business.id,
        dedupeKey: `business:${business.id}:restored:${at}`,
    };
}

export function offerSuspended(offer: Offer, at: string, review?: Review): NotificationContent {
    return {
        type: "offer_suspended",
        title: `“${offer.title}” is off the site for now`,
        body: whyNot(
            "offer",
            "suspended",
            review,
            "We've emailed you why. Vouchers people already claimed still work.",
        ),
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer:${offer.id}:suspended:${at}`,
    };
}

export function offerRestored(offer: Offer, at: string): NotificationContent {
    return {
        type: "offer_restored",
        title: `“${offer.title}” is back`,
        // The directory is hidden (lib/features.ts), so saying an
        // offer is back in it is saying something that is not true.
        body: DIRECTORY_ENABLED
            ? "It's on your page and in the directory again, and anything printed with its QR code works again too."
            : "It's back on your page, and anything printed with its QR code works again too.",
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer:${offer.id}:restored:${at}`,
    };
}

// An edit to a live offer is reviewed on its own, so the offer never
// leaves the site (docs/OFFER-EDIT-REVIEW.md).
export function offerEditApproved(edit: { id: string; offerTitle: string; businessId: string }): NotificationContent {
    return {
        type: "offer_edit_approved",
        title: `Your changes to “${edit.offerTitle}” are live`,
        body: "It never came off the site while we looked, so anything printed with its QR code kept working.",
        href: `/business/${edit.businessId}/offers`,
        businessId: edit.businessId,
        dedupeKey: `offer-edit:${edit.id}`,
    };
}

export function offerEditRejected(
    edit: { id: string; offerTitle: string; businessId: string },
    review?: Review,
): NotificationContent {
    return {
        type: "offer_edit_rejected",
        title: `We couldn't approve the new wording for “${edit.offerTitle}”`,
        body: whyNot(
            "offer",
            "rejected",
            review,
            "The offer is still live with the words we approved. We've emailed you what to change.",
        ),
        href: `/business/${edit.businessId}/offers`,
        businessId: edit.businessId,
        dedupeKey: `offer-edit:${edit.id}`,
    };
}

// ---------------------------------------------------------------------------
// The first one through the door
// ---------------------------------------------------------------------------

// Everything else a business hears from us is an approval, an expiry, a
// stock alert or a bill. This is the only one that is good news about a
// customer, and it is sent once, ever (lib/first-customer.ts).
export function firstCustomer(
    business: Business,
    customer: { kind: "voucher" | "card"; what: string },
): NotificationContent {
    return {
        type: "first_customer",
        title: `Your first customer at ${business.name}`,
        body: customer.kind === "voucher"
            ? `Somebody claimed “${customer.what}”. They'll show a code on their phone — scan it when they're in.`
            : `Somebody joined your stamp card for “${customer.what}”. Scan their phone to add a stamp when they're in.`,
        href: customer.kind === "voucher"
            ? `/business/${business.id}/redemptions`
            : `/business/${business.id}/loyalty`,
        businessId: business.id,
        dedupeKey: `business:${business.id}:first-customer`,
    };
}

// ---------------------------------------------------------------------------
// Stock
// ---------------------------------------------------------------------------

export function offerFullyClaimed(offer: {
    id: string;
    title: string;
    businessId: string;
    maxRedemptions: number;
}): NotificationContent {
    return {
        type: "offer_fully_claimed",
        title: `All ${offer.maxRedemptions} of “${offer.title}” have been claimed`,
        body: "Nobody else can claim it. Anyone holding a voucher can still use it until it expires.",
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer:${offer.id}:offer_fully_claimed`,
    };
}

export function offerLowStock(offer: {
    id: string;
    title: string;
    businessId: string;
    remaining: number;
}): NotificationContent {
    return {
        type: "offer_low_stock",
        title: `Only ${offer.remaining === 1 ? "1 claim" : `${offer.remaining} claims`} left on “${offer.title}”`,
        body: "Raise the limit if you'd like more people to have it, or let it run out.",
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer:${offer.id}:offer_low_stock`,
    };
}

// A plan ending, said in the app as well as by email: the people who
// run a business are not all the person whose card Stripe has
// (lib/plan-ending.ts).
export function planEnding(plan: {
    businessId: string;
    businessName: string;
    ends: string | null;
    stopping: number;
}): NotificationContent {
    return {
        type: "plan_ending",
        title: plan.ends
            ? `${plan.businessName}'s plan ends on ${plan.ends}`
            : `${plan.businessName}'s plan has ended`,
        body: `${plan.stopping === 1 ? "One thing" : `${plan.stopping} things`} change, and your stamp card is not one of them. We've emailed you the lot.`,
        href: `/business/${plan.businessId}/billing`,
        businessId: plan.businessId,
        dedupeKey: `plan-ending:${plan.businessId}`,
    };
}

// A trial that took no card ends by stopping, so the one thing that
// business has to do is add one. The email says so five days out; this
// is the same thing where they already are, because the person who
// reads the dashboard is not always the person who reads the email.
export function trialCardMissing(trial: {
    businessId: string;
    businessName: string;
    ends: string;
}): NotificationContent {
    return {
        type: "trial_card_missing",
        title: `${trial.businessName} goes back to Free on ${trial.ends}`,
        body: "There's no card on your trial, so nothing is charged and nothing will be — it stops on that date unless you add one.",
        href: `/business/${trial.businessId}/billing`,
        businessId: trial.businessId,
        dedupeKey: `trial-card-missing:${trial.businessId}`,
    };
}

// ---------------------------------------------------------------------------
// The plan, and what it was holding up
// ---------------------------------------------------------------------------

// A downgrade takes every offer but the newest off the directory
// (apply_business_plan), and until this it happened without a word.
export function offersPaused(plan: {
    businessId: string;
    paused: number;
}): NotificationContent {
    return {
        type: "offers_paused",
        title: DIRECTORY_ENABLED
            ? plan.paused === 1
                ? "An offer has come off the directory"
                : `${plan.paused} offers have come off the directory`
            : plan.paused === 1
              ? "An offer has come off your page"
              : `${plan.paused} offers have come off your page`,
        body: "Free keeps your newest offer live and pauses the rest. They go back up the moment you're on a paid plan again — nothing is deleted.",
        href: `/business/${plan.businessId}/billing`,
        businessId: plan.businessId,
        // Per downgrade, not per offer: one line, not four.
        dedupeKey: `offers-paused:${plan.businessId}:${plan.paused}`,
    };
}

export function paymentFailed(business: Business): NotificationContent {
    return {
        type: "payment_failed",
        title: `We couldn't take the payment for ${business.name}`,
        body: "Your card was declined. Update it in billing and we'll try again — nothing stops while there's still time.",
        href: `/business/${business.id}/billing`,
        businessId: business.id,
        dedupeKey: `payment-failed:${business.id}`,
    };
}

// ---------------------------------------------------------------------------
// Things running out
// ---------------------------------------------------------------------------

export function offerExpiring(offer: {
    id: string;
    title: string;
    businessId: string;
    days: number;
}): NotificationContent {
    return {
        type: "offer_expiring",
        title:
            offer.days <= 1
                ? `“${offer.title}” ends tomorrow`
                : `“${offer.title}” ends in ${offer.days} days`,
        body: "Give it longer, or let it finish and write the next one. Anything already claimed can still be used.",
        href: `/business/${offer.businessId}/offers`,
        businessId: offer.businessId,
        dedupeKey: `offer-expiring:${offer.id}`,
    };
}

// A sheet in a window outlives the offer it was printed for. The scan
// never dead-ends — it falls back to the business page — but the
// business is the only one who can put it right (lib/qr-target.ts).
export function posterPointingNowhere(poster: {
    id: string;
    label: string;
    businessId: string;
    problem: string;
}): NotificationContent {
    return {
        type: "poster_pointing_nowhere",
        title: `The poster “${poster.label}” is advertising something that has ended`,
        body: `${poster.problem} Whoever scans it lands on your page instead. Print a new one, or take it down.`,
        href: `/business/${poster.businessId}/qr`,
        businessId: poster.businessId,
        dedupeKey: `poster-nowhere:${poster.id}`,
    };
}

// ---------------------------------------------------------------------------
// The customer's side
// ---------------------------------------------------------------------------

export function rewardReady(card: {
    id: string;
    programId: string;
    businessName: string;
    reward: string;
    // An open card fills again and again, and each round is its own
    // reward: the count of rewards already claimed keeps the second one
    // from being read as a repeat of the first.
    round: number;
}): NotificationContent {
    const reward = card.reward.trim();

    return {
        type: "reward_ready",
        title: `Your card at ${card.businessName} is full`,
        body: `Ask for ${reward.charAt(0).toLowerCase() + reward.slice(1)} next time you're in. Show them the card and they'll do the rest.`,
        href: `/loyalty/${card.programId}`,
        dedupeKey: `reward-ready:${card.id}:${card.round}`,
    };
}

export function voucherExpiring(voucher: {
    id: string;
    offerTitle: string;
    offerSlug: string;
    businessName: string;
}): NotificationContent {
    return {
        type: "voucher_expiring",
        title: `Your voucher at ${voucher.businessName} runs out tomorrow`,
        body: `“${voucher.offerTitle}” — today or tomorrow is the last of it.`,
        href: `/offers/${voucher.offerSlug}`,
        dedupeKey: `voucher-expiring:${voucher.id}`,
    };
}

export function followedBusinessClosed(business: Business): NotificationContent {
    return {
        type: "followed_business_closed",
        title: `${business.name} has left Promotello`,
        body: "Anything you were holding for them won't be honoured here any more. Worth checking before you make the trip.",
        href: "/dashboard",
        dedupeKey: `business-closed:${business.id}`,
    };
}

// ---------------------------------------------------------------------------
// Receipts
// ---------------------------------------------------------------------------
//
// Claiming an offer or joining a card is not worth a notification: the
// person just did it and the thing is on the screen in front of them.
// Being marked used is the opposite — somebody else's phone did it, it
// is the moment the thing disappears, and it is the only place a
// mistake shows up. Quiet, in the list, where a record belongs rather
// than an interruption.

export function voucherUsed(voucher: {
    id: string;
    offerTitle: string;
    businessName: string;
}): NotificationContent {
    return {
        type: "voucher_used",
        title: `Voucher used at ${voucher.businessName}`,
        body: `“${voucher.offerTitle}” was marked used just now. If that wasn't you, say so while you are still in the shop.`,
        href: "/dashboard/redemptions",
        // A voucher is used once, for good.
        dedupeKey: `voucher-used:${voucher.id}`,
    };
}

export function rewardGiven(card: {
    id: string;
    programId: string;
    businessName: string;
    reward: string;
    // Rewards claimed on this card including this one, so a card that
    // fills again gets its own receipt each time.
    round: number;
    finished: boolean;
}): NotificationContent {
    const reward = card.reward.trim();

    return {
        type: "reward_given",
        title: `Reward claimed at ${card.businessName}`,
        body: `${reward.charAt(0).toUpperCase() + reward.slice(1)} — handed over just now. ${
            card.finished
                ? "That was the last of this card."
                : "Your card starts again from the next stamp."
        }`,
        href: `/loyalty/${card.programId}`,
        dedupeKey: `reward-given:${card.id}:${card.round}`,
    };
}

// ---------------------------------------------------------------------------
// Ours
// ---------------------------------------------------------------------------

// Four queues that only ever spoke when somebody went looking. One line
// a day, with the counts, and only when there is something in them.
export function adminQueue(waiting: {
    day: string;
    businesses: number;
    offers: number;
    edits: number;
    categories: number;
}): NotificationContent {
    const parts = [
        waiting.businesses > 0 ? `${waiting.businesses} business${waiting.businesses === 1 ? "" : "es"} to review` : null,
        waiting.offers > 0 ? `${waiting.offers} offer${waiting.offers === 1 ? "" : "s"} to review` : null,
        waiting.edits > 0 ? `${waiting.edits} edit${waiting.edits === 1 ? "" : "s"} to read` : null,
        waiting.categories > 0 ? `${waiting.categories} without a category` : null,
    ].filter(Boolean);

    const total = waiting.businesses + waiting.offers + waiting.edits + waiting.categories;

    return {
        type: "admin_queue",
        title: total === 1 ? "One thing is waiting for you" : `${total} things are waiting for you`,
        body: parts.join(", ") + ".",
        href: "/admin",
        dedupeKey: `admin-queue:${waiting.day}`,
    };
}

export function newOfferFromFollowed(offer: {
    id: string;
    title: string;
    slug: string;
    discount: string;
    businessName: string;
}): NotificationContent {
    return {
        type: "new_offer_from_followed",
        title: `${offer.businessName}: ${offer.discount}`,
        body: offer.title,
        href: `/offers/${offer.slug}`,
        dedupeKey: `new-offer:${offer.id}`,
    };
}

// A reward voucher from an automation — a welcome, a birthday, a nudge
// to come back. The voucher is theirs; it is in the wallet already.
export function voucherIssued(voucher: {
    id: string;
    reward: string;
    businessName: string;
}): NotificationContent {
    return {
        type: "voucher_issued",
        title: `${voucher.businessName} sent you ${voucher.reward}`,
        body: "It's in your vouchers. Show the code when you're there.",
        href: "/dashboard/redemptions",
        dedupeKey: `voucher:${voucher.id}`,
    };
}

// The card a business ran has ended, and the customer filled theirs just
// as it did. The new one is already in their wallet — this is them being
// told, not being asked.
export function newLoyaltyCard(card: {
    id: string;
    programId: string;
    stampsRequired: number;
    reward: string;
    businessName: string;
}): NotificationContent {
    const reward = card.reward.trim();

    return {
        type: "loyalty_card_issued",
        title: `${card.businessName} has a new card: ${card.stampsRequired} stamps for ${
            reward.charAt(0).toLowerCase() + reward.slice(1)
        }`,
        body: "It's in your stamp cards, with your next stamp waiting to go on it.",
        href: `/loyalty/${card.programId}`,
        dedupeKey: `loyalty-card:${card.id}`,
    };
}
