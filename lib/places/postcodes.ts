// Postcodes, one rule per country.
//
// No Next.js, no Supabase and no network, so a form can use this in the
// browser and the unit tests can import it as it is. Anything that needs to
// ask a service where a postcode is goes through lookupPostcode() instead.

import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export type Country = "GB";

export const DEFAULT_COUNTRY: Country = "GB";

export function isCountry(value: string): value is Country {
    return value in rules;
}

type PostcodeRule = {
    // The pattern a full postcode matches once spaces are out and it is
    // upper case. Must stay in step with public.normalise_postcode(), which
    // tests/unit/postcodes.test.ts checks by reading the migration.
    pattern: RegExp;
    // How many characters off the end are the inward code -- the half after
    // the space, which is what the space goes in front of.
    inward: number;
    // Where the country is, for locations saved before a lookup has told us
    // anything more precise.
    timeZone: string;
};

const rules: Record<Country, PostcodeRule> = {
    GB: {
        pattern: /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/,
        inward: 3,
        timeZone: DEFAULT_TIME_ZONE,
    },
};

export function timeZoneForCountry(country: Country) {
    return rules[country].timeZone;
}

// "bs7 8aa" → "BS7 8AA", or null if it isn't a full postcode for that
// country. Null is the only failure: this says nothing about whether the
// postcode exists, which only a lookup can answer.
export function normalisePostcode(country: Country, raw: string | null | undefined) {
    const rule = rules[country];
    const compact = (raw ?? "").replace(/\s/g, "").toUpperCase();

    if (!rule || !rule.pattern.test(compact)) return null;

    return `${compact.slice(0, -rule.inward)} ${compact.slice(-rule.inward)}`;
}

// "BS7 8AA" → "BS7". The half of the postcode that names the area, and the
// half people quote when they mean a part of town.
export function outcodeOf(postcode: string) {
    return postcode.split(" ")[0];
}

// "BS7 8AA" → "BS7 8". A sector is a few streets: small enough that the
// businesses in one are almost always in the same neighbourhood, which is
// how the address form guesses an area.
export function sectorOf(postcode: string) {
    const [outcode, inward = ""] = postcode.split(" ");
    return inward ? `${outcode} ${inward[0]}` : outcode;
}

// What a lookup answers, whatever the country, because what we do with it --
// file a location under a city -- is the same everywhere. districtCode is
// the important one: a city is a district, and a district we have never seen
// before makes a new city the first time a business there signs up.
export type PostcodeLookup = {
    country: Country;
    postcode: string;
    outcode: string;
    sector: string;
    latitude: number;
    longitude: number;
    // The council (GB), the county (US), or whatever that country calls the
    // thing a city is made from.
    districtCode: string;
    districtName: string;
    ward: string | null;
    // Three more the lookup knows, and none of them files anything:
    // they only feed the suggestions on To sort
    // (docs/UK-WIDE-SORTING.md). A built-up area is the town itself --
    // BS7 is Bristol's, BS37 is Yate's -- which is the one that tells
    // a suburb from a town inside one council.
    builtUpArea: string | null;
    travelToWorkArea: string | null;
    parish: string | null;
    timeZone: string;
};

export type LookupFailureReason =
    // Not a postcode for that country. The one failure a form can fix.
    | "invalid"
    // A real-looking postcode the service doesn't have. New postcodes can
    // take three months to appear, so this is not the business's mistake
    // and is never shown as an error.
    | "not_found"
    // Somewhere we have no adapter for, or Northern Ireland.
    | "unsupported_country"
    // The service is down or slow. Try again later, never block anybody.
    | "unavailable";

export type LookupResult =
    | { ok: true; lookup: PostcodeLookup }
    | { ok: false; reason: LookupFailureReason; place?: string };
