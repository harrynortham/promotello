// The line under the greeting on the dashboard home page.
//
// The date is said first by the caller, because that part never
// changes. What follows does: somebody opening this at four o'clock
// with eleven people through the door wants telling, and somebody
// opening it with nothing live wants a nudge rather than a zero.
//
// Four lines, in order of what is true. The first that fits wins.
export function helloLine({
    cameInToday,
    somethingLive,
    pageIsLive,
}: {
    // Vouchers used plus stamps given since midnight.
    cameInToday: number;
    // A live offer or a stamp card: something a customer could be
    // holding right now.
    somethingLive: boolean;
    // The page itself is approved and open.
    pageIsLive: boolean;
}) {
    if (cameInToday > 0) {
        const people = cameInToday === 1 ? "1 person" : `${cameInToday} people`;

        return `${people} came in because of you. Nice one.`;
    }

    if (somethingLive) {
        return "Doors open. Let's get some people in.";
    }

    if (pageIsLive) {
        return "Nothing live yet. Give them a reason to pop in.";
    }

    return "Let's get some people through the door.";
}
