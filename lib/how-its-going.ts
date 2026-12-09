import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// The sums behind "How it's going"
// (docs/restyle/mockups/69-dashboard-how-its-going.html).
//
// Kept out of the page because every one of them is a claim made to a
// business about its own trade, and a claim is worth testing. The
// page draws; this decides what there is to draw, and says nothing
// when the data cannot back it.

export type PeriodId = "week" | "month" | "quarter" | "joined";

export const periods: {
    id: PeriodId;
    label: string;
    /** For "12 more than last {word}." Empty where there is nothing before it. */
    word: string;
    /** For "...walked in {phrase}." "this 3 months" is not English. */
    phrase: string;
}[] = [
    { id: "week", label: "This week", word: "week", phrase: "this week" },
    { id: "month", label: "This month", word: "month", phrase: "this month" },
    { id: "quarter", label: "Last 3 months", word: "3 months", phrase: "in the last 3 months" },
    { id: "joined", label: "Since you joined", word: "", phrase: "since you joined" },
];

export function periodFrom(given: string | undefined): PeriodId {
    return periods.some((p) => p.id === given) ? (given as PeriodId) : "month";
}

// A day in London, as YYYY-MM-DD. The business's week, not UTC's.
export function londonDay(at: Date): string {
    return at.toLocaleDateString("en-CA", { timeZone: DEFAULT_TIME_ZONE });
}

function minusDays(day: string, n: number): string {
    const at = new Date(`${day}T12:00:00Z`);
    at.setUTCDate(at.getUTCDate() - n);
    return at.toISOString().slice(0, 10);
}

// Monday is the start of the week: a shop's week, not a spreadsheet's.
// Exported because the page editor's tap counts start on the
// same Monday these periods do, and two answers to that is one
// too many.
export function mondayOf(day: string): string {
    const at = new Date(`${day}T12:00:00Z`);
    const weekday = (at.getUTCDay() + 6) % 7;
    return minusDays(day, weekday);
}

export type Range = {
    from: string;
    to: string;
    /** How many days it covers, both ends included. */
    days: number;
    /**
     * Whether the period before this one is worth comparing against.
     * "Since you joined" has nothing before it, and a business that
     * joined inside the period has a half-empty one behind it.
     */
    comparable: boolean;
};

export function rangeFor(period: PeriodId, today: string, joined: string): Range {
    const span = (from: string): Range => {
        const start = from < joined ? joined : from;
        const days = Math.round(
            (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000,
        ) + 1;

        return {
            from: start,
            to: today,
            days,
            // Only if the whole period before it was also after they
            // joined -- otherwise "12 fewer than last month" compares
            // against a month they were not on Promotello for.
            comparable: period !== "joined" && minusDays(from, 1) >= joined && from >= joined,
        };
    };

    if (period === "week") return span(mondayOf(today));
    if (period === "month") return span(`${today.slice(0, 7)}-01`);
    if (period === "quarter") return span(minusDays(today, 89));

    return { from: joined, to: today, days: span(joined).days, comparable: false };
}

// "12 more than last month." Null when there is nothing honest to
// compare against, which is not the same as a comparison of zero.
export function comparedWithBefore(
    now: number,
    before: number,
    word: string,
    comparable: boolean,
): string | null {
    if (!comparable || !word) return null;

    const difference = now - before;

    if (difference === 0) return `The same as last ${word}.`;

    return `${Math.abs(difference)} ${difference > 0 ? "more" : "fewer"} than last ${word}.`;
}

// "9 in 10 people who grab an offer turn up to use it." Held back
// under ten grabs, where one person either way swings it by a whole
// point and the sentence sounds more certain than it is.
export const ENOUGH_TO_RATE = 10;

export function turnUpLine(grabbed: number, used: number): string | null {
    if (grabbed < ENOUGH_TO_RATE) return null;

    const inTen = Math.round((Math.min(used, grabbed) / grabbed) * 10);

    if (inTen <= 0) return null;

    return inTen >= 10
        ? "Everybody who grabs an offer turns up to use it."
        : `${inTen} in 10 people who grab an offer turn up to use it.`;
}

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Enough of a pattern to act on. Four weeks, so every weekday has
// been seen four times and one quiet Tuesday is not the whole story.
export const ENOUGH_FOR_A_PATTERN = 28;

/**
 * The quietest day, when there is one worth naming: a third below the
 * average or more. A business whose days are all much the same is
 * told nothing, because there is nothing to tell.
 */
export function quietestDay(
    byDay: Record<number, number>,
    days: number,
): { day: string; index: number } | null {
    if (days < ENOUGH_FOR_A_PATTERN) return null;

    const counts = Array.from({ length: 7 }, (_, i) => byDay[i] ?? 0);
    const total = counts.reduce((sum, n) => sum + n, 0);

    if (total === 0) return null;

    const average = total / 7;
    const quietest = counts.indexOf(Math.min(...counts));

    if (counts[quietest] > average * (2 / 3)) return null;

    return { day: DAYS[quietest], index: quietest };
}

// The busiest day, for the chart's own description.
export function busiestDays(byDay: Record<number, number>): { day: string; count: number }[] {
    return Array.from({ length: 7 }, (_, i) => ({ day: DAYS[i], count: byDay[i] ?? 0 }))
        .sort((a, b) => b.count - a.count);
}
