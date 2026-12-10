// One line about a place somebody follows (mockup 227).
//
// Nothing in the product records what a customer has already seen, so
// "new" can only mean recently started or recently ended. Both are
// windowed: an offer that ended in March is not news in December, and
// a line claiming otherwise is worse than no line.
//
// 227 writes "Nothing new this week." The window here is 30 days,
// because a small place puts an offer up every month or two rather
// than every week, and a page that says "nothing new this week" every
// week is a page nobody reads.

export const NEWS_WINDOW_DAYS = 30;

export type PlaceOffer = {
    headline: string;
    endsAt: string | null;
    startedAt: string;
    expiresAt: string | null;
};

const ENDS = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const LATER = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

// "until Saturday" inside the week, "until 3 February" beyond it:
// a weekday eight days out is next Saturday, not this one.
export function until(endsAt: string, today: Date) {
    const ends = new Date(endsAt);
    const days = Math.round((ends.getTime() - today.getTime()) / 86_400_000);

    return days >= 0 && days <= 6 ? `until ${ENDS.format(ends)}` : `until ${LATER.format(ends)}`;
}

function withinWindow(when: string, today: Date) {
    return (today.getTime() - new Date(when).getTime()) / 86_400_000 <= NEWS_WINDOW_DAYS;
}

// What to say under a place's name, or null when the place has never
// had an offer at all -- there the line and its rule are left out
// rather than filled with a sentence about nothing.
export function placeNews(
    offers: { live: PlaceOffer | null; ended: PlaceOffer | null },
    today: Date,
) {
    const { live, ended } = offers;

    // Something to take beats something that has gone.
    if (live) {
        return live.expiresAt
            ? `${live.headline}, ${until(live.expiresAt, today)}.`
            : `${live.headline}.`;
    }

    if (ended && ended.expiresAt && withinWindow(ended.expiresAt, today)) {
        return `${ended.headline} has ended.`;
    }

    // They have had offers before, so "nothing new" is a fact about
    // this place rather than a shrug.
    return ended ? "Nothing new just now." : null;
}
