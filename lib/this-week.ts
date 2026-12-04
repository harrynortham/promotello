// When this week started, as an instant.
//
// Which Monday is not decided here: londonDay() and mondayOf() in
// lib/how-its-going.ts already answer that, and the counts on the
// page editor start on the same Monday as every other period in the
// dashboard. All this adds is the conversion a timestamp column
// needs -- midnight London is 00:00Z in winter and 23:00Z the
// evening before in summer, and a query that ignores that loses the
// first hour of trade on a Monday in June.

import { londonDay, mondayOf } from "@/lib/how-its-going";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export function weekStarted(now: Date = new Date()): Date {
    const midnight = new Date(`${mondayOf(londonDay(now))}T00:00:00Z`);

    // What London was on that morning, applied backwards.
    const asLondon = new Date(midnight.toLocaleString("en-US", { timeZone: DEFAULT_TIME_ZONE }));
    const asUtc = new Date(midnight.toLocaleString("en-US", { timeZone: "UTC" }));

    return new Date(midnight.getTime() + (asUtc.getTime() - asLondon.getTime()));
}

// What the editor says above the counts, so the number and the words
// cannot disagree.
export const COUNTED_SINCE = "Taps are counted from Monday.";
