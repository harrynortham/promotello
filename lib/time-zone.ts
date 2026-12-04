// What time it is where the business is.
//
// Promotello is in Great Britain, so every location's time zone is
// Europe/London and nothing here changes a single displayed time today.
// It exists so that a second country is an addition rather than a hunt:
// the string was typed out about a hundred times across the app and the
// migrations, and every one of them was a place that would have had to be
// found and understood later (docs/COUNTRIES.md).
//
// Two things to reach for:
//
//   timeZoneFor(location)   a time that belongs to one business -- their
//                           opening hours, when an offer runs, what their
//                           own dashboard calls today
//   DEFAULT_TIME_ZONE       a time that belongs to us -- an admin page, a
//                           cron run, a platform number. Promotello is run
//                           from the UK and its day starts when ours does.
//
// A customer's own pages are the third case and use the default too: a
// voucher expiring "tomorrow" is tomorrow where the shop is, and the shop
// is in the UK.

// Where Promotello is run from. Also the fallback for a location saved
// before its postcode was looked up, which is the same answer the
// database's own default gives (20270507090000).
export const DEFAULT_TIME_ZONE = "Europe/London";

type HasTimeZone = {
    time_zone?: string | null;
    // A business, with its locations loaded. The first location is the
    // one shown, and the only one a business has today.
    business_locations?: { time_zone?: string | null }[] | { time_zone?: string | null } | null;
};

// The time zone a business's own times are in. Takes a location row, a
// business row with its locations, or nothing at all, so a caller never
// has to go and fetch one to ask.
export function timeZoneFor(subject: HasTimeZone | null | undefined) {
    if (!subject) return DEFAULT_TIME_ZONE;

    if (subject.time_zone?.trim()) return subject.time_zone.trim();

    const locations = subject.business_locations;
    const location = Array.isArray(locations) ? locations[0] : locations;

    return location?.time_zone?.trim() || DEFAULT_TIME_ZONE;
}
