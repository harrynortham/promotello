import { FREE_LIVE_OFFER_LIMIT, type PlanTier } from "@/lib/billing";

// true / false, or a short value such as "1" or "Unlimited".
export type Availability = boolean | string;

// The five things a business is actually trying to do. Twenty rows
// in one list is a wall; the same twenty under five headings is a
// page somebody can find their way around.
export type FeatureGroup = "found" | "back" | "messages" | "knowing" | "running";

export const FEATURE_GROUPS: { id: FeatureGroup; title: string }[] = [
    { id: "found", title: "Getting found" },
    { id: "back", title: "Bringing them back" },
    { id: "messages", title: "Messages that send themselves" },
    { id: "knowing", title: "Knowing what worked" },
    { id: "running", title: "Running the place" },
];

type ComparisonRow = Record<PlanTier, Availability> & {
    feature: string;
    group: FeatureGroup;
    // Worth a line on a plan card. The cards hold four or five, not
    // twenty, and picking them by hand in the pricing page is how
    // that page and this table drifted apart in the first place.
    card?: boolean;
    // How the feature reads in a plan's "plus" list, when the plan adds it.
    plus?: string;
    // How it reads in a plan's list instead of "Feature: value",
    // for a value that is a qualifier rather than a number.
    freeLine?: string;
    // How it reads in a list when the plan's allowance is exactly one.
    // "Live offers: 1" is a table cell read aloud; a list wants
    // English. Only used while the number really is 1, so raising the
    // limit falls back to "Live offers: 2" rather than lying.
    one?: string;
};

// What each plan includes. The features page and the billing page both show
// this, so it's the one place to change when a plan changes.
export const planComparison: ComparisonRow[] = [
    // No directory row: DIRECTORY_ENABLED is false, so there is no
    // listing to be in and saying otherwise sells something that does
    // not exist. The page itself is the link-in-bio row below, which
    // is what a business actually gets.
    { feature: "Live offers", one: "One live offer at a time", card: true, group: "found", free: String(FREE_LIVE_OFFER_LIMIT), pro: "Unlimited", growth: "Unlimited", plus: "Unlimited live offers" },
    { feature: "Scan-to-redeem vouchers", card: true, group: "found", free: true, pro: true, growth: true },
    { feature: "QR posters with scan counts", one: "One QR poster, with its scans counted", card: true, group: "found", free: "1", pro: "Unlimited", growth: "Unlimited", plus: "A QR poster for every spot, with scans compared" },
    { feature: "Team accounts for your staff", group: "running", free: true, pro: true, growth: true },
    { feature: "Digital stamp card", card: true, group: "back", free: false, pro: true, growth: true, plus: "A digital stamp card, stamped by your staff" },
    // The page opens on every plan, but what it lists is the people
    // on the stamp card, and the card is Pro. On Free it shows a
    // follower count and an invitation to make one, which is not a
    // feature worth claiming.
    {
        feature: "Your customers by name", card: true, group: "knowing",
        free: false,
        pro: true,
        growth: true,
        plus: "Who is on your card, who is one stamp away, and who has gone quiet",
    },
    { feature: "Followers emailed every new offer", card: true, group: "back", free: false, pro: true, growth: true },
    { feature: "Google review prompts", group: "back", free: false, pro: true, growth: true, plus: "Google review prompts after a visit" },
    { feature: "Share links, Instagram images and captions", group: "found", free: true, pro: true, growth: true },
    // Free because it spreads Promotello: every bio link is our address
    // in somebody's Instagram profile, and a visit from one is now
    // told apart from the rest on the How it's going page.
    // Free for the same reason the bio link is: a business with
    // something worth claiming on its page is a page worth visiting.
    { feature: "Ready-made offer templates", group: "found", free: true, pro: true, growth: true },
    {
        feature: "Your page, customisable", card: true, group: "found",
        free: true,
        pro: true,
        growth: true,
        plus: "One link for your Instagram bio, with your offers, card and hours on it",
    },
    {
        feature: "How it's going, by week, month or since you joined", group: "knowing",
        free: true,
        pro: true,
        growth: true,
        plus: "Who walked in because of Promotello, where they found you and which days are busiest",
    },
    {
        feature: "Stamp card messages: welcome and reward ready", group: "messages",
        free: false,
        pro: true,
        growth: true,
        plus: "A welcome when somebody starts your stamp card, and a nudge when it is full",
    },
    {
        feature: "Bring a friend reward", card: true, group: "back",
        free: false,
        pro: true,
        growth: true,
        plus: "A reward when a customer brings somebody new in",
    },
    {
        feature: "New-follower welcome, birthday, win-back and nearly-there messages", card: true, group: "messages",
        free: false,
        pro: false,
        growth: true,
        plus: "A welcome for new followers, plus birthday, win-back and one-stamp-to-go emails that run themselves",
    },
    {
        feature: "Write the words each message sends", group: "messages",
        free: false,
        pro: true,
        growth: true,
        plus: "Every automatic message in your own words",
    },
    // The report is the proof, and the business that most needs it is
    // the one deciding whether to pay (docs/LAUNCH-FUNNEL.md). What
    // Growth buys is the detail behind it, not the evidence itself.
    { feature: "Monthly report by email", freeLine: "A short monthly report by email", card: true, group: "knowing", free: "Short", pro: "Short", growth: "Full", plus: "The whole month in your monthly email, every number with last month beside it" },
    // Every plan says when an offer runs; Growth is the voucher
    // itself refusing outside those hours when staff scan it.
    { feature: "Quiet hours enforced when scanned", card: true, group: "running", free: false, pro: false, growth: true, plus: "A voucher scanned outside an offer's hours won't be marked as used" },
    // The one a stamp card app can't print: it was never there for the
    // first visit.
    {
        feature: "First-time customers and who came back", group: "knowing",
        freeLine: "How many came for the first time, and how many came back",
        free: "Totals",
        pro: "Totals",
        growth: "Month by month",
        plus: "First-timers and returns broken down month by month",
    },
];

// What a plan adds over the one below it.
export function planAdds(tier: "pro" | "growth") {
    const below: PlanTier = tier === "growth" ? "pro" : "free";
    return planComparison
        .filter((row) => row[tier] !== false && row[tier] !== row[below])
        .map((row) => row.plus ?? row.feature);
}

// What the Free plan includes, for the billing page's three cards
// (docs/restyle/mockups/73). planAdds() answers "what does this plan
// add over the one below", which Free has no answer to -- so this is
// what it simply has, read from the same table.
export function freeIncludes() {
    return planComparison
        .filter((row) => row.free !== false)
        .map((row) =>
            typeof row.free === "string" && row.free !== "true"
                ? (row.one && row.free === "1"
                      ? row.one
                      : (row.freeLine ?? `${row.feature}: ${row.free}`))
                : row.feature,
        );
}

// The three columns of "What's on which plan", built from the table
// above rather than written out beside it. The features page used to
// keep its own list and drifted: it sold Team as Pro when every plan
// has had it, and offered Free "a QR poster for your window" when
// what Free gets is a poster that counts its scans.
//
// Free lists what it has. Pro and Growth list what they add, which
// is what planAdds() already answers.
export function planColumns() {
    const say = (row: ComparisonRow, tier: PlanTier) => {
        const value = row[tier];

        if (value === "1" && row.one) return row.one;
        if (tier === "free" && row.freeLine) return row.freeLine;

        return typeof value === "string" && value !== "true"
            ? `${row.feature}: ${value}`
            : row.feature;
    };

    return [
        {
            tier: "free" as const,
            name: "Free",
            items: planComparison.filter((row) => row.free !== false).map((row) => say(row, "free")),
        },
        { tier: "pro" as const, name: "Pro", items: planAdds("pro") },
        { tier: "growth" as const, name: "Growth", items: planAdds("growth") },
    ];
}

// The four or five lines a plan card carries, from the same table the
// comparison uses. The pricing page wrote its own and they drifted:
// it offered "@yourshop" to businesses that are not shops, and sold
// Free "a QR poster" when what Free gets is one that counts its
// scans.
export function planCardPoints(tier: PlanTier) {
    const rows = planComparison.filter((row) => row.card);

    if (tier === "free") {
        // Only what Free actually has. A row like "Monthly report:
        // Short" is a taste of a paid feature, and a card is not the
        // place to explain that -- the comparison below is.
        return rows
            .filter((row) => row.free === true || /^\d+$/.test(String(row.free)))
            .map((row) =>
                typeof row.free === "string"
                    ? (row.one && row.free === "1"
                          ? row.one
                          : (row.freeLine ?? `${row.feature}: ${row.free}`))
                    : row.feature,
            );
    }

    const below: PlanTier = tier === "growth" ? "pro" : "free";

    return rows
        .filter((row) => row[tier] !== false && row[tier] !== row[below])
        .map((row) => row.plus ?? row.feature);
}

// The same three columns, but each one's items under the five
// headings rather than in one run. Twenty-four lines in a column is
// a list nobody finishes; the same lines in five short groups is one
// somebody can scan for the thing they came for.
export function planColumnsGrouped() {
    const say = (row: ComparisonRow, tier: PlanTier) => {
        const value = row[tier];

        if (value === "1" && row.one) return row.one;
        if (tier === "free" && row.freeLine) return row.freeLine;

        return typeof value === "string" && value !== "true"
            ? `${row.feature}: ${value}`
            : row.feature;
    };

    return (["free", "pro", "growth"] as const).map((tier) => {
        const below: PlanTier = tier === "growth" ? "pro" : "free";

        const rows =
            tier === "free"
                ? planComparison.filter((row) => row.free !== false)
                : planComparison.filter(
                      (row) => row[tier] !== false && row[tier] !== row[below],
                  );

        return {
            tier,
            name: tier === "free" ? "Free" : tier === "pro" ? "Pro" : "Growth",
            groups: FEATURE_GROUPS.map((group) => ({
                title: group.title,
                items: rows
                    .filter((row) => row.group === group.id)
                    .map((row) => (tier === "free" ? say(row, tier) : (row.plus ?? row.feature))),
            })).filter((group) => group.items.length > 0),
        };
    });
}
