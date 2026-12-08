import { FREE_LIVE_OFFER_LIMIT } from "@/lib/billing";

// Which pile an offer is in, and what the tabs above them say.
//
// docs/restyle/mockups/66-dashboard-offers-list.html draws four:
// Live, Coming up, Ended, Drafts. The states that decide it are
// approval_status, expires_at, starts_at, draft_at, paused_at and
// plan_paused_at (20270331090000).
//
// In lib-shaped code rather than in the page because the rules are
// the kind that get a test: node --test cannot load a .tsx.

export type OfferGroup = "live" | "paused" | "upcoming" | "ended" | "drafts";

export type GroupableOffer = {
    approval_status: string;
    expires_at: string;
    starts_at: string | null;
    draft_at: string | null;
    paused_at: string | null;
    plan_paused_at: string | null;
};

// `today` is an argument so this can be tested without a clock.
export function groupOf(offer: GroupableOffer, today: string): OfferGroup {
    // Unfinished beats everything: a draft with a date in the past is
    // still a draft, not an ended offer.
    if (offer.draft_at) return "drafts";

    // No end date: it has not ended, and never will on its own.
    if (offer.expires_at !== null && offer.expires_at < today) return "ended";

    // Rejected and suspended sit with Live rather than disappearing.
    // They are the ones a business most wants to find, and the list
    // is where they look (the mockup has nowhere for them; the
    // status pill and the reason go on the card).
    if (offer.approval_status === "rejected" || offer.approval_status === "suspended") {
        return "live";
    }

    if (offer.starts_at && offer.starts_at > today) return "upcoming";

    // Paused is its own pile. Either pause -- the business's own switch
    // or the one a downgrade sets -- means nobody can claim it, so
    // counting it under Live said "Live (1)" about an offer no customer
    // could see (M13). The card always said "Paused by you" underneath;
    // the count above it disagreed.
    if (offer.paused_at || offer.plan_paused_at) return "paused";

    return "live";
}

export function groupOffers<T extends GroupableOffer>(offers: T[], today: string) {
    const groups: Record<OfferGroup, T[]> = {
        live: [],
        paused: [],
        upcoming: [],
        ended: [],
        drafts: [],
    };

    for (const offer of offers) {
        groups[groupOf(offer, today)].push(offer);
    }

    return groups;
}

// What stops an offer being claimable, in the order a business would
// want to hear it. Null means it is out there working.
export function whyNotLive(offer: GroupableOffer): string | null {
    if (offer.draft_at) return "Not finished";
    if (offer.plan_paused_at) return `Paused · Free plan keeps ${FREE_LIVE_OFFER_LIMIT} live`;
    if (offer.paused_at) return "Paused by you";
    // Nothing creates a pending offer any more (20270401090000) and
    // the migration approved the ones that were waiting. Kept so a row
    // that somehow gets there is explained rather than looking live.
    if (offer.approval_status === "pending") return "Not published";
    if (offer.approval_status === "rejected") return "Needs changes";
    if (offer.approval_status === "suspended") return "Suspended";
    return null;
}

// "What worked best": only with enough ended offers to compare, and
// only what the numbers say.
//
// The mockup's version reads "afternoon offers have done better than
// morning ones for you so far", which is a trend drawn through four
// points. This says which one brought the most people in, and stops.
export function bestOffer<T extends { title: string; used: number }>(
    ended: T[],
    minimum = 3,
): T | null {
    const withUses = ended.filter((offer) => offer.used > 0);
    if (withUses.length < minimum) return null;

    const best = withUses.reduce((a, b) => (b.used > a.used ? b : a));

    // A winner that only ties is not a finding.
    return withUses.filter((offer) => offer.used === best.used).length === 1 ? best : null;
}
