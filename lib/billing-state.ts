import { plans, type PlanKey } from "@/lib/billing";

// What the top of the billing page says, in every state, as one
// function so it can be read and tested without a browser or Stripe
// (docs/restyle/mockups/73).
//
// Money is plain: no jokes, no nudging, and never a date or a figure
// that is not real. Where a state has nothing true to promise, it
// says less rather than more.

export type Standing = {
    status: string;
    planKey: PlanKey | null;
    // What the webhook recorded, which survives when the price id
    // does not map to a plan we know -- an older price, a price made
    // by hand in Stripe, or seeded data. Without it a paying business
    // reads as Free, which is the worst thing this page could say.
    tier: string | null;
    cancelAtPeriodEnd: boolean;
    hasPaymentMethod: boolean | null;
    // Already formatted for display, or null when there is no date.
    trialEnd: string | null;
    periodEnd: string | null;
    founding: boolean;
};

export type NextStep = "add_card" | "update_card" | "see_pro" | null;

export type Headline = {
    // "Pro, free until 24 February" -- the plan and the date that
    // matters, in one line.
    title: string;
    // What happens next and what it costs.
    detail: string | null;
    action: NextStep;
    foundingPill: boolean;
    pastDue: boolean;
};

const actions: Record<Exclude<NextStep, null>, string> = {
    add_card: "Add a card",
    update_card: "Update your card",
    see_pro: "See Pro",
};

export function actionLabel(step: NextStep) {
    return step ? actions[step] : null;
}

export function headlineFor(standing: Standing | null): Headline {
    if (!standing) {
        return {
            title: "Free",
            detail: "Your page and one live offer, for as long as you like.",
            action: "see_pro",
            foundingPill: false,
            pastDue: false,
        };
    }

    const plan = standing.planKey ? plans[standing.planKey] : null;

    // No plan we can name, but there is a subscription. Say the tier
    // the webhook recorded and leave the money out, rather than
    // inventing either.
    const name = plan
        ? plan.name.replace(" · founding member", "")
        : standing.tier
          ? standing.tier.charAt(0).toUpperCase() + standing.tier.slice(1)
          : "Your plan";
    const price = plan ? `${plan.price} a ${plan.interval}` : null;
    const founding = standing.founding;

    if (["past_due", "unpaid"].includes(standing.status)) {
        return {
            title: `${name}, payment overdue`,
            detail: `Your last payment failed. Update your card to keep ${name}.`,
            action: "update_card",
            foundingPill: founding,
            pastDue: true,
        };
    }

    if (standing.cancelAtPeriodEnd && standing.periodEnd) {
        return {
            title: `${name} until ${standing.periodEnd}`,
            detail: `It ends on ${standing.periodEnd}. You keep everything until then, and nothing more is charged.`,
            action: null,
            foundingPill: founding,
            pastDue: false,
        };
    }

    if (standing.status === "trialing" && standing.trialEnd) {
        // A trial can run without a card. Then nothing is charged on
        // that date -- the plan stops instead -- and telling them a
        // payment is coming says the one thing they must do is done.
        const noCard = standing.hasPaymentMethod === false;

        return {
            title: `${name}, free until ${standing.trialEnd}`,
            detail: noCard
                ? `There's no card on this yet, so ${name} stops on ${standing.trialEnd} unless you add one. Nothing is charged until you do.`
                : price
                  ? `Your first payment of ${price} is taken on ${standing.trialEnd}.`
                  : `Your first payment is taken on ${standing.trialEnd}.`,
            action: noCard ? "add_card" : "update_card",
            foundingPill: founding,
            pastDue: false,
        };
    }

    if (standing.status === "active") {
        if (standing.periodEnd) {
            return {
                title: `${name}, next payment ${standing.periodEnd}`,
                detail: price
                    ? `${price}, on ${standing.periodEnd}.`
                    : `Your next payment is on ${standing.periodEnd}.`,
                action: "update_card",
                foundingPill: founding,
                pastDue: false,
            };
        }

        // Live, and we have no date for the next payment. True either
        // way: an active subscription that is not cancelling renews.
        return {
            title: name,
            detail: price
                ? `${price}, renewing automatically.`
                : "Renewing automatically. Stripe has the dates.",
            action: "update_card",
            foundingPill: founding,
            pastDue: false,
        };
    }

    if (standing.status === "trialing") {
        return {
            title: `${name}, on a free trial`,
            detail:
                standing.hasPaymentMethod === false
                    ? "There's no card on this yet, so nothing is charged until you add one."
                    : "Your first payment is taken when the trial ends.",
            action: standing.hasPaymentMethod === false ? "add_card" : "update_card",
            foundingPill: founding,
            pastDue: false,
        };
    }

    // A status we have no sentence for -- incomplete, paused,
    // anything Stripe adds later. Say which one it is rather than
    // leaving the card bare: the word is true even when we have
    // nothing else, and a plan name on its own tells nobody
    // anything.
    return {
        title: name,
        detail: `Stripe has this plan as ${standing.status.replace(/_/g, " ")}.`,
        action: "update_card",
        foundingPill: founding,
        pastDue: false,
    };
}
