// Cleaning a typed town before it is matched.
//
// The field is freehand and people fill it the way they write an
// envelope: "Clifton, Bristol", "Bristol, UK", "bristol, avon",
// "Bristol City Centre", sometimes a postcode, sometimes their own
// business name. None of that is wrong, and none of it is refused.
//
// Cleaning only decides where a location is filed. **The business's
// page always shows exactly what they typed** -- the town column keeps
// their words and nothing here is written back to it.
//
// The same list and the same rule live in SQL, in
// 20270513090000_a_town_is_a_name_somebody_sorted.sql, and
// tests/unit/places.test.ts holds the two together the way it does for
// name_key.

// Words that say which country, not which town. Dropped from the end
// of a name, in any case, with or without punctuation.
export const COUNTRY_WORDS = [
    "uk",
    "united kingdom",
    "gb",
    "great britain",
    "england",
    "scotland",
    "wales",
];

// Counties people still write on envelopes that are not how anything
// is filed. Avon is the one that matters around Bristol: it stopped
// existing in 1996 and is still typed every day.
export const COUNTY_WORDS = ["avon", "middlesex", "humberside", "cleveland"];

// A full postcode or an outcode on its own: "BS7 8NZ", "BS7".
const POSTCODE_SHAPED = /^[a-z]{1,2}\d[a-z\d]?(\s*\d[a-z]{2})?$/i;

export function looksLikeAPostcode(value: string | null | undefined) {
    return POSTCODE_SHAPED.test((value ?? "").trim());
}

// What to match a typed town by. Their words in, a name to look up
// out, or null when there is nothing left to look up.
export function cleanTownName(value: string | null | undefined): string | null {
    const parts = (value ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        // A part that is only a postcode says where, not which town.
        .filter((part) => !looksLikeAPostcode(part))
        .filter((part) => {
            const folded = part.toLowerCase().replace(/\./g, "").trim();

            return !COUNTRY_WORDS.includes(folded) && !COUNTY_WORDS.includes(folded);
        });

    return parts.join(", ") || null;
}

// The parts of a cleaned name, last first.
//
// "Clifton, Bristol" is tried as Bristol and then as Clifton, because
// the last part is the wider place on an envelope. A part that matches
// a sorted town files the location there, and the part before it is
// the area when the business left the area field empty.
export function townNameParts(value: string | null | undefined): string[] {
    const cleaned = cleanTownName(value);

    if (!cleaned) return [];

    return cleaned
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .reverse();
}
