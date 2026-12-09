import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// Whether an offer can be used at this moment, and what to say when it
// cannot.
//
// The badge on an offer's page reads "On now" when somebody standing in
// the shop could use it, and says when it runs otherwise -- "On
// Fridays", "On weekdays, until 10am". Saying "On now" about an offer
// that only runs on Fridays, on a Tuesday, is the kind of small lie
// that costs somebody a wasted walk.
//
// The same reading as offer_available_now() in the database
// (20270511090000), which is what refuses a claim outside the window:
//
//   when ends > starts  -> now is between them
//   else                -> now is after the start OR before the end,
//                          because the window runs past midnight
//
// In the shop's own time zone, not the reader's. An offer's hours are a
// fact about where it is.

export type OfferWindow = {
    days: number[] | null;
    from: string | null;
    until: string | null;
};

// Minutes since midnight, and the weekday, where the shop is.
function clockAt(now: Date, timeZone: string) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).formatToParts(now);

    const at = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(at("weekday"));

    return { weekday, minutes: Number(at("hour")) * 60 + Number(at("minute")) };
}

const asMinutes = (time: string) => {
    const [hours, mins] = time.slice(0, 5).split(":").map(Number);

    return hours * 60 + mins;
};

export function offerIsOnNow(
    window: OfferWindow,
    now = new Date(),
    timeZone = DEFAULT_TIME_ZONE,
) {
    const { weekday, minutes } = clockAt(now, timeZone);

    if (weekday === -1) return true;

    // No days chosen means every day, the same as the database reads it.
    const days = window.days;

    if (days && days.length > 0 && !days.includes(weekday)) return false;

    const from = window.from ? asMinutes(window.from) : null;
    const until = window.until ? asMinutes(window.until) : null;

    if (from === null && until === null) return true;
    if (from === null) return minutes < until!;
    if (until === null) return minutes >= from;

    // A window whose end is earlier in the day than its start runs past
    // midnight: 6pm to 1am is on at half past midnight (H8).
    return until > from ? minutes >= from && minutes < until : minutes >= from || minutes < until;
}
