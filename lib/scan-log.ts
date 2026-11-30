// The words round the log on Used and stamped
// (docs/restyle/mockups/67-dashboard-redemptions.html).

export type When = "today" | "week" | "month";
export type What = "everything" | "offers" | "stamps" | "rewards";

export const whens: { id: When; label: string }[] = [
    { id: "today", label: "Today" },
    { id: "week", label: "This week" },
    { id: "month", label: "This month" },
];

export const whats: { id: What; label: string }[] = [
    { id: "everything", label: "Everything" },
    { id: "offers", label: "Offers" },
    { id: "stamps", label: "Stamps" },
    { id: "rewards", label: "Rewards" },
];

export const whenFrom = (given: string | undefined): When =>
    whens.some((w) => w.id === given) ? (given as When) : "today";

export const whatFrom = (given: string | undefined): What =>
    whats.some((w) => w.id === given) ? (given as What) : "everything";

const LONDON = "Europe/London";

export const londonDay = (at: Date): string =>
    at.toLocaleDateString("en-CA", { timeZone: LONDON });

function minusDays(day: string, n: number): string {
    const at = new Date(`${day}T12:00:00Z`);
    at.setUTCDate(at.getUTCDate() - n);
    return at.toISOString().slice(0, 10);
}

export function rangeFor(when: When, today: string): { from: string; to: string } {
    if (when === "today") return { from: today, to: today };

    if (when === "week") {
        const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
        return { from: minusDays(today, weekday), to: today };
    }

    return { from: `${today.slice(0, 7)}-01`, to: today };
}

/**
 * The heading over a day's rows: "Today, Friday 27 November", then
 * "Yesterday", then the date on its own.
 */
export function dayHeading(day: string, today: string): string {
    const named = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
    });

    if (day === today) return `Today, ${named}`;
    if (day === minusDays(today, 1)) return "Yesterday";

    return named;
}

export function timeOfDay(at: string): string {
    return new Date(at)
        .toLocaleTimeString("en-GB", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZone: LONDON,
        })
        .replace(" ", "")
        .toLowerCase();
}

export type ScanRow = {
    kind: "offer" | "stamp" | "reward";
    id: string;
    at: string;
    who: string;
    what: string;
    scanned_by: string | null;
    taken_back_at: string | null;
    taken_back_by: string | null;
};

/** The log in the order it is read: newest day first, newest row first. */
export function byDay(rows: ScanRow[]): { day: string; rows: ScanRow[] }[] {
    const days = new Map<string, ScanRow[]>();

    for (const row of rows) {
        const day = londonDay(new Date(row.at));
        days.set(day, [...(days.get(day) ?? []), row]);
    }

    return [...days.entries()]
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .map(([day, inThatDay]) => ({ day, rows: inThatDay }));
}

export const TAG: Record<ScanRow["kind"], string> = {
    offer: "Offer",
    stamp: "Stamp",
    reward: "Reward",
};

// A cell beginning with one of these is read as a formula by Excel.
const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(value: string | null): string {
    const text = value ?? "";
    const safe = FORMULA.test(text) ? `'${text}` : text;

    return `"${safe.replace(/"/g, '""')}"`;
}

export function scanLogCsv(rows: ScanRow[]): string {
    const head = ["Date", "Time", "Customer", "What", "Kind", "Scanned by", "Taken back"];

    const body = rows.map((row) => [
        londonDay(new Date(row.at)),
        timeOfDay(row.at),
        row.who,
        row.what,
        TAG[row.kind],
        row.scanned_by,
        row.taken_back_at ? `Taken back by ${row.taken_back_by ?? "somebody"}` : "",
    ]);

    return [head, ...body].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
