// The words the Customers page puts round the numbers
// (docs/restyle/mockups/68-dashboard-customers.html).
//
// Separate from the page because each one is a sentence shown to a
// business about a real person, and "Joined in September" being a
// month out is the sort of thing nobody notices until a customer
// mentions it.

export type Filter = "everyone" | "card" | "nearly" | "quiet";

export const filters: { id: Filter; label: string }[] = [
    { id: "everyone", label: "Everyone" },
    { id: "card", label: "Stamp card" },
    { id: "nearly", label: "Nearly there" },
    { id: "quiet", label: "Gone quiet" },
];

export function filterFrom(given: string | undefined): Filter {
    return filters.some((f) => f.id === given) ? (given as Filter) : "everyone";
}

const LONDON = "Europe/London";

function dayIn(at: Date): string {
    return at.toLocaleDateString("en-CA", { timeZone: LONDON });
}

function daysBetween(then: string, now: string): number {
    return Math.round(
        (Date.parse(`${now}T12:00:00Z`) - Date.parse(`${then}T12:00:00Z`)) / 86_400_000,
    );
}

/**
 * "Joined this week", or the month they joined. A month is enough:
 * the exact day is not something a business needs about a customer,
 * and "Joined on 14 September" reads like a file on somebody.
 */
export function joinedLine(joined: string, now = new Date()): string {
    const days = daysBetween(dayIn(new Date(joined)), dayIn(now));

    if (days <= 7) return "Joined this week";

    return `Joined in ${new Date(joined).toLocaleDateString("en-GB", {
        month: "long",
        timeZone: LONDON,
    })}`;
}

/**
 * When they were last in, in the words somebody would use out loud.
 * Null when they have never been: "Not been in yet" is the truth and
 * "Never" reads like a judgement.
 */
export function lastVisitLine(lastVisit: string | null, now = new Date()): string {
    if (!lastVisit) return "Not been in yet";

    const days = daysBetween(dayIn(new Date(lastVisit)), dayIn(now));

    if (days <= 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;

    const weeks = Math.floor(days / 7);
    if (weeks < 5) return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;

    const months = Math.floor(days / 30);
    return months <= 1 ? "1 month ago" : `${months} months ago`;
}

export type Person = {
    name: string;
    connection: string;
    joined: string;
    stamps: number;
    stamps_required: number;
    last_visit: string | null;
    reward_ready: boolean;
    nearly_there: boolean;
    gone_quiet: boolean;
};

// A cell that begins with one of these is read as a formula by Excel
// and Numbers, so a name like "=cmd" would run when the file is
// opened. Prefixing with an apostrophe makes it text again.
const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(value: string | number | null): string {
    const text = value === null || value === undefined ? "" : String(value);
    const safe = FORMULA.test(text) ? `'${text}` : text;

    return `"${safe.replace(/"/g, '""')}"`;
}

export function customersCsv(people: Person[], now = new Date()): string {
    const head = ["Name", "Connection", "Joined", "Stamps", "Last visit", "State"];

    const rows = people.map((one) => {
        const state = one.reward_ready
            ? "Reward ready"
            : one.nearly_there
              ? "Nearly there"
              : one.gone_quiet
                ? "Gone quiet"
                : "";

        return [
            one.name,
            one.connection === "card" ? "Stamp card" : one.connection,
            joinedLine(one.joined, now),
            `${one.stamps} of ${one.stamps_required}`,
            lastVisitLine(one.last_visit, now),
            state,
        ];
    });

    return [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
