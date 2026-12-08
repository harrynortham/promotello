import { z } from "zod";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// day_of_week is 0 for Sunday, as in Postgres. The week is shown Monday first.
export const WEEK = [
    { dayOfWeek: 1, name: "Monday" },
    { dayOfWeek: 2, name: "Tuesday" },
    { dayOfWeek: 3, name: "Wednesday" },
    { dayOfWeek: 4, name: "Thursday" },
    { dayOfWeek: 5, name: "Friday" },
    { dayOfWeek: 6, name: "Saturday" },
    { dayOfWeek: 0, name: "Sunday" },
];

export type HoursRow = {
    day_of_week: number;
    is_closed: boolean;
    opens_at: string | null;
    closes_at: string | null;
};

// A day is unset ("") until the owner picks open or closed.
export const daySchema = z
    .object({
        status: z.enum(["", "open", "closed"]),
        opensAt: z.string(),
        closesAt: z.string(),
    })
    .superRefine((day, context) => {
        if (day.status === "") {
            context.addIssue({ code: "custom", path: ["status"], message: "Choose open or closed." });
        } else if (day.status === "open") {
            if (!day.opensAt || !day.closesAt) {
                context.addIssue({ code: "custom", path: ["closesAt"], message: "Add an opening and a closing time." });
            } else if (day.opensAt === day.closesAt) {
                // A closing time earlier in the day than the opening one
                // is the next morning: a bar open 6pm to 1am, which is
                // most of what this is sold to. openingLabel() below has
                // always read it that way, and the constraint that
                // refused it is gone (20270522090000).
                //
                // The same time twice is the one case that cannot mean
                // that, because a window of no length is a typo.
                context.addIssue({
                    code: "custom",
                    path: ["closesAt"],
                    message: "The opening and closing times are the same.",
                });
            }
        }
    });

export type DayValues = z.input<typeof daySchema>;

// A week of them, which is what every form that sets hours collects.
export const hoursSchema = z.object({ days: z.array(daySchema).length(7) });

export type HoursValues = z.input<typeof hoursSchema>;

// What the business_hours table wants, from what the form collects.
export function hoursRowsFor(businessId: string, days: DayValues[]) {
    return days.map((day, index) => ({
        business_id: businessId,
        day_of_week: WEEK[index].dayOfWeek,
        is_closed: day.status === "closed",
        opens_at: day.status === "open" ? day.opensAt : null,
        closes_at: day.status === "open" ? day.closesAt : null,
    }));
}

// Saved rows, in WEEK order, as form values. Days with no row stay unset.
export function hoursToValues(rows: HoursRow[]): DayValues[] {
    return WEEK.map(({ dayOfWeek }) => {
        const row = rows.find((item) => item.day_of_week === dayOfWeek);
        if (!row) return { status: "", opensAt: "", closesAt: "" };
        return {
            status: row.is_closed ? "closed" : "open",
            opensAt: row.opens_at?.slice(0, 5) ?? "",
            closesAt: row.closes_at?.slice(0, 5) ?? "",
        };
    });
}

// "9:00am", "5:30pm"
export function formatHour(value: string) {
    const [hours, minutes] = value.split(":").map(Number);
    const suffix = hours < 12 ? "am" : "pm";
    return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}${suffix}`;
}

// The opening window itself, for the card beside the setup flow.
//
// Not openingLabel: that answers "are they open now", which on the
// screen where somebody is still typing their hours reads as "Closed
// today" against the hours they just entered. This answers what the
// hours are. Where the week is not all one window -- a late Thursday,
// a short Sunday -- it shows the one that covers the most days, which
// is the one a reader would call "their hours".
export function hoursSummary(days: DayValues[]): string {
    const windows = days
        .filter((day) => day.status === "open" && day.opensAt && day.closesAt)
        .map((day) => `${formatHour(day.opensAt)}–${formatHour(day.closesAt)}`);

    if (windows.length === 0) return "";

    const seen = new Map<string, number>();

    for (const window of windows) seen.set(window, (seen.get(window) ?? 0) + 1);

    return [...seen].sort((a, b) => b[1] - a[1])[0][0];
}

// Open or shut, right now, in words.
//
// For the bio page, where "Opening hours" is a link somebody has to
// press to learn the one thing they wanted. Everything here is Europe/
// London: the whole directory is one country, and a café's closing time
// is a local fact rather than an instant.
//
// A day that runs past midnight closes the next morning, so a bar open
// until 1am is open at half past midnight rather than shut all day.
//
// The time zone is the business's own: "Open till 5" is a fact about
// where they are, and a shop's hours have never been in the reader's
// time zone. It defaults to ours, which is right for every business in
// Great Britain and is also what a location saved before its postcode
// was looked up has (lib/time-zone.ts).
export function openingLabel(
    rows: HoursRow[],
    now = new Date(),
    timeZone = DEFAULT_TIME_ZONE,
): string {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).formatToParts(now);

    const at = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const today = days.indexOf(at("weekday"));
    const minutes = Number(at("hour")) * 60 + Number(at("minute"));

    if (today === -1) return "Opening hours";

    const dayFor = (offset: number) =>
        rows.find((row) => row.day_of_week === (today + offset + 7) % 7);

    const asMinutes = (value: string) => {
        const [hours, mins] = value.split(":").map(Number);
        return hours * 60 + mins;
    };

    // Still inside yesterday's late closing.
    const yesterday = dayFor(-1);
    if (yesterday && !yesterday.is_closed && yesterday.opens_at && yesterday.closes_at) {
        const opens = asMinutes(yesterday.opens_at);
        const closes = asMinutes(yesterday.closes_at);
        if (closes < opens && minutes < closes) return `Open until ${formatHour(yesterday.closes_at)}`;
    }

    const day = dayFor(0);
    if (!day || day.is_closed || !day.opens_at || !day.closes_at) return "Closed today";

    const opens = asMinutes(day.opens_at);
    const closes = asMinutes(day.closes_at);
    const overnight = closes < opens;

    if (minutes < opens) return `Opens at ${formatHour(day.opens_at)}`;
    if (overnight || minutes < closes) return `Open until ${formatHour(day.closes_at)}`;

    return "Closed now";
}

// The three quick ways to fill a week in, from mockups 174 and 182.
//
// They are a faster way to type the same seven rows, not a second
// way to store hours: each one spreads a handful of times across the
// week and hands back the same DayValues[] every form here collects.
// Nothing about business_hours changes.
export type HoursPattern = "same" | "split" | "each";

export const HOURS_PATTERNS: { id: HoursPattern; label: string }[] = [
    { id: "same", label: "Same every day" },
    { id: "split", label: "Weekdays and weekends" },
    { id: "each", label: "Each day on its own" },
];

function open(opensAt: string, closesAt: string): DayValues {
    return { status: "open", opensAt, closesAt };
}

const SHUT: DayValues = { status: "closed", opensAt: "", closesAt: "" };

// WEEK is Monday first, so 0-4 are the weekdays and 5-6 the weekend.
export function spreadHours(
    pattern: HoursPattern,
    times: { weekday: { opensAt: string; closesAt: string }; weekend?: { opensAt: string; closesAt: string } | null },
    current: DayValues[],
): DayValues[] {
    if (pattern === "each") return current;

    const weekday = open(times.weekday.opensAt, times.weekday.closesAt);

    if (pattern === "same") return WEEK.map(() => ({ ...weekday }));

    const weekend = times.weekend ? open(times.weekend.opensAt, times.weekend.closesAt) : SHUT;

    return WEEK.map((_, index) => ({ ...(index < 5 ? weekday : weekend) }));
}

// Which pattern a week already matches, so somebody coming back to a
// page that has hours lands on the one that describes them rather
// than on the first button.
export function patternOf(days: DayValues[]): HoursPattern {
    const same = (a: DayValues, b: DayValues) =>
        a.status === b.status && a.opensAt === b.opensAt && a.closesAt === b.closesAt;

    if (days.every((day) => same(day, days[0]))) return "same";

    const weekdays = days.slice(0, 5);
    const weekend = days.slice(5);

    if (weekdays.every((day) => same(day, weekdays[0])) && weekend.every((day) => same(day, weekend[0]))) {
        return "split";
    }

    return "each";
}
