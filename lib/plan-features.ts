import { FREE_LIVE_OFFER_LIMIT, type PlanTier } from "@/lib/billing";

// true / false, or a short value such as "1" or "Unlimited".
export type Availability = boolean | string;

type ComparisonRow = Record<PlanTier, Availability> & {
    feature: string;
    // How the feature reads in a plan's "plus" list, when the plan adds it.
    plus?: string;
};

// What each plan includes. The features page and the billing page both show
// this, so it's the one place to change when a plan changes.
export const planComparison: ComparisonRow[] = [
    // No directory row: DIRECTORY_ENABLED is false, so there is no
    // listing to be in and saying otherwise sells something that does
    // not exist. The page itself is the link-in-bio row below, which
    // is what a business actually gets.
    { feature: "Live offers", free: String(FREE_LIVE_OFFER_LIMIT), pro: "Unlimited", growth: "Unlimited", plus: "Unlimited live offers" },
    { feature: "Scan-to-redeem vouchers", free: true, pro: true, growth: true },
    { feature: "QR posters with scan counts", free: "1", pro: "Unlimited", growth: "Unlimited", plus: "A QR poster for every spot, with scans compared" },
    { feature: "Team members for your staff", free: true, pro: true, growth: true },
    { feature: "Digital stamp card", free: false, pro: true, growth: true, plus: "A digital stamp card, stamped by your staff" },
    // The page opens on every plan, but what it lists is the people
    // on the stamp card, and the card is Pro. On Free it shows a
    // follower count and an invitation to make one, which is not a
    // feature worth claiming.
    {
        feature: "Your customers by name",
        free: false,
        pro: true,
        growth: true,
        plus: "Who is on your card, who is one stamp away, and who has gone quiet",
    },
    { feature: "Followers emailed every new offer", free: false, pro: true, growth: true },
    { feature: "Google review prompts", free: false, pro: true, growth: true, plus: "Google review prompts after a visit" },
    { feature: "Share links, Instagram images and captions", free: true, pro: true, growth: true },
    // Free because it spreads Promotello: every bio link is our address
    // in somebody's Instagram profile, and a visit from one is now
    // told apart from the rest on the How it's going page.
    // Free for the same reason the bio link is: a business with
    // something worth claiming on its page is a page worth visiting.
    { feature: "Offer templates to start from", free: true, pro: true, growth: true },
    {
        feature: "Link-in-bio page you arrange",
        free: true,
        pro: true,
        growth: true,
        plus: "One link for your Instagram bio, with your offers, card and hours on it",
    },
    {
        feature: "How it's going, by week, month or since you joined",
        free: true,
        pro: true,
        growth: true,
        plus: "Who walked in because of Promotello, where they found you and which days are busiest",
    },
    {
        feature: "Stamp card messages: welcome and reward ready",
        free: false,
        pro: true,
        growth: true,
        plus: "A welcome when somebody starts your stamp card, and a nudge when it is full",
    },
    {
        feature: "New offer email to your followers",
        free: false,
        pro: true,
        growth: true,
        plus: "Your followers emailed every new offer",
    },
    {
        feature: "Bring a friend reward",
        free: false,
        pro: true,
        growth: true,
        plus: "A reward when a customer brings somebody new in",
    },
    {
        feature: "Welcome, birthday, win-back and nearly-there messages",
        free: false,
        pro: false,
        growth: true,
        plus: "Welcome, birthday, win-back and one-stamp-to-go emails that run themselves",
    },
    {
        feature: "Write the words each message sends",
        free: false,
        pro: true,
        growth: true,
        plus: "Every automatic message in your own words",
    },
    // The report is the proof, and the business that most needs it is
    // the one deciding whether to pay (docs/LAUNCH-FUNNEL.md). What
    // Growth buys is the detail behind it, not the evidence itself.
    { feature: "Monthly report by email", free: "Short", pro: "Short", growth: "Full", plus: "The whole month in your monthly email, every number with last month beside it" },
    // Every plan says when an offer runs; Growth is the voucher
    // itself refusing outside those hours when staff scan it.
    { feature: "Quiet hours enforced when scanned", free: false, pro: false, growth: true, plus: "Quiet hours: outside an offer's times the voucher won't mark as used" },
    // The one a stamp card app can't print: it was never there for the
    // first visit.
    {
        feature: "First-time customers and who came back",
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
                ? `${row.feature}: ${row.free}`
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
