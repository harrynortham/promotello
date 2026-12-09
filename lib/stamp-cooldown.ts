// The wait between two stamps on one card (M3).
//
// add_stamp_to_card() refuses a second stamp within ten minutes of the
// last one, and its own comment says why: "Stops one visit being
// stamped twice by a double scan." It is a double-scan guard, not one
// stamp per visit -- somebody who buys a second coffee an hour later
// has earned a second stamp, and nothing here should stop them.
//
// What was wrong was never the ten minutes. It was that the screen
// offered "Add a stamp", the press failed, and the dialog said "That
// card was stamped a moment ago. Give it a minute." -- a minute being
// a tenth of the real wait, said to somebody standing in front of a
// customer.

import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export const STAMP_COOLDOWN_MINUTES = 10;

// Said as the time of day rather than a countdown: a person reading it
// is looking at a clock and a queue, not a timer, and "from 3:18pm" is
// something they can act on without doing arithmetic.
//
// In the shop's own time zone, not the server's and not the reader's.
// "The next stamp can go on from 3:18pm" is a fact about the clock on
// the wall behind the person holding the phone (lib/time-zone.ts, and
// the same reasoning as openingLabel()).
export function clockTime(at: Date, timeZone = DEFAULT_TIME_ZONE) {
    return at
        .toLocaleTimeString("en-GB", {
            timeZone,
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
        })
        .replace(/\s/g, "")
        .toLowerCase();
}

export function stampCooldown(
    lastStampedAt: string | null,
    now = new Date(),
    timeZone = DEFAULT_TIME_ZONE,
) {
    if (!lastStampedAt) return null;

    const last = new Date(lastStampedAt);

    if (Number.isNaN(last.getTime())) return null;

    const nextAt = new Date(last.getTime() + STAMP_COOLDOWN_MINUTES * 60_000);
    const msLeft = nextAt.getTime() - now.getTime();

    if (msLeft <= 0) return null;

    return {
        stampedAt: clockTime(last, timeZone),
        nextAt: clockTime(nextAt, timeZone),
        // Rounded up, so a wait of 61 seconds is "2 minutes" rather
        // than "1" running out while they read it.
        minutesLeft: Math.ceil(msLeft / 60_000),
    };
}
