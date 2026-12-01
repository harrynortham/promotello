// What a poster says when the business writes nothing. The fields
// show these as placeholders, and the sheet prints them, so the two
// cannot drift: one place works them out.

export type Suggestion = { eyebrow: string; headline: string };

export function suggestedWords({
    target,
    businessName,
    offerTitle,
    card,
}: {
    target: string;
    businessName: string;
    offerTitle?: string | null;
    card?: { stamps_required: number; reward: string } | null;
}): Suggestion {
    if (target === "review") {
        return { eyebrow: "Enjoyed it?", headline: "Leave us a review" };
    }

    if (target === "follow") {
        return { eyebrow: "Follow us", headline: "Be first to know" };
    }

    if (target === "stamp_card" && card) {
        const reward = card.reward.charAt(0).toLowerCase() + card.reward.slice(1);

        return {
            eyebrow: `Collect ${card.stamps_required} stamps`,
            headline: `Get ${reward}`,
        };
    }

    if (offerTitle) {
        return { eyebrow: "Exclusive offer", headline: offerTitle };
    }

    return { eyebrow: "Scan for offers", headline: `See what's on at ${businessName}` };
}
