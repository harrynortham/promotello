// Where a postcode is, for any country.
//
// One function, one shape of answer, one adapter per country. Everything
// that needs to know where an address is asks here, so adding a country is
// a file in lib/places/ and a line in the adapters below, rather than a
// change anywhere else (docs/COUNTRIES.md).

import { lookupGb } from "@/lib/places/gb";
import {
    isCountry,
    normalisePostcode,
    type Country,
    type LookupFailureReason,
    type LookupResult,
} from "@/lib/places/postcodes";

export {
    DEFAULT_COUNTRY,
    isCountry,
    normalisePostcode,
    outcodeOf,
    sectorOf,
    timeZoneForCountry,
    type Country,
    type LookupFailureReason,
    type LookupResult,
    type PostcodeLookup,
} from "@/lib/places/postcodes";

const adapters: Record<Country, (postcode: string) => Promise<LookupResult>> = {
    GB: lookupGb,
};

// Look a postcode up. Never throws: a failure is a value, because every
// caller has something sensible to do with one.
export async function lookupPostcode(country: string, raw: string): Promise<LookupResult> {
    if (!isCountry(country)) return { ok: false, reason: "unsupported_country", place: country };

    const postcode = normalisePostcode(country, raw);

    if (!postcode) return { ok: false, reason: "invalid" };

    return adapters[country](postcode);
}

// What to say about a failure, where a business reads it. "not_found" and
// "unavailable" are not errors and never go in an error message: see
// docs/UK-WIDE-PLAN.md Phase 4 and docs/restyle/DESIGN.md.
export function lookupProblem(result: { reason: LookupFailureReason; place?: string }) {
    switch (result.reason) {
        case "invalid":
            return "Enter a full postcode, like BS7 8AA.";
        case "unsupported_country":
            return `Promotello isn't in ${result.place ?? "that country"} yet.`;
        case "not_found":
            return "We don't recognise that postcode yet, so fill in your town and area below.";
        case "unavailable":
            return "We couldn't check that postcode just now, so fill in your town and area below.";
    }
}
