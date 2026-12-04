// postcodes.io: where a GB postcode is.
//
// Free, no key, and storable with the attribution below, because it is
// Ordnance Survey OpenData and ONS open data rather than anybody's product.
// There is no paid location service in Promotello and this is why we can do
// without one.
//
// Server only. Every answer is written to postcode_lookups so the same
// postcode is never asked for twice, and the browser cannot write that.

import {
    normalisePostcode,
    outcodeOf,
    sectorOf,
    timeZoneForCountry,
    type Country,
    type LookupResult,
    type PostcodeLookup,
} from "@/lib/places/postcodes";

const ENDPOINT = "https://api.postcodes.io";

// Short, because a business is waiting at a form field. A slow answer is
// the same as no answer: the address saves as typed and the daily cron
// fills the rest in.
const TIMEOUT_MS = 4000;

// The most the bulk endpoint takes in one request.
export const BULK_LIMIT = 100;

// Required wherever the data is shown, which for us is the footer.
export const GB_ATTRIBUTION =
    "Contains OS data © Crown copyright and database right; "
    + "contains Royal Mail data © Royal Mail copyright and database right; "
    + "contains National Statistics data © Crown copyright and database right";

// Northern Ireland, refused rather than filed. The service answers for it
// -- BT1 1AA comes back as Belfast -- but NI postcodes are licensed by Land
// and Property Services rather than open like the rest, which is why the
// leads import refuses them too (20270204090000_the_postcode_is_the_key.sql).
// Every BT outcode is Northern Ireland and no other outcode is.
const NORTHERN_IRELAND = "Northern Ireland";

export function isNorthernIreland(postcode: string) {
    return outcodeOf(postcode).startsWith("BT");
}

// What ONS calls a council, shortened to what people call the place. The
// council is "Bristol, City of"; the city is Bristol. Only these two
// qualifiers are stripped -- anything else odd about a name is fixed by
// renaming the city on the cities page, which is what that page is for.
const QUALIFIERS = [", City of", ", County of"];

export function cleanDistrictName(name: string) {
    const qualifier = QUALIFIERS.find((suffix) => name.endsWith(suffix));
    return qualifier ? name.slice(0, -qualifier.length) : name;
}

// One postcode's row from postcodes.io. Only the fields we read.
export type PostcodesIoResult = {
    postcode: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
    admin_district: string | null;
    admin_ward: string | null;
    // Three more that only feed the suggestions on To sort. None of
    // them files anything (docs/UK-WIDE-SORTING.md).
    bua: string | null;
    ttwa: string | null;
    parish: string | null;
    codes?: { admin_district?: string | null };
};

// postcodes.io answers with a name for every postcode, including where
// there is nothing to name: a place with no parish comes back as
// "Westminster, unparished area", and a field it cannot answer comes
// back as one of the pseudo-codes ONS uses for "none of these". Both
// are an absence, so both are null here.
const NOTHING = /, unparished area$|^unparished area$|^nonbua$/i;

export function realPlaceName(name: string | null | undefined) {
    if (!name) return null;

    const trimmed = name.trim();

    return !trimmed || NOTHING.test(trimmed) ? null : trimmed;
}

const country: Country = "GB";

// postcodes.io's answer, in the shape every country's adapter returns.
// Pure, so the unit tests read it from saved fixtures and never go near the
// network.
export function readPostcodesIo(result: PostcodesIoResult): LookupResult {
    const postcode = normalisePostcode(country, result.postcode);

    if (!postcode) return { ok: false, reason: "invalid" };

    if (result.country === NORTHERN_IRELAND || isNorthernIreland(postcode)) {
        return { ok: false, reason: "unsupported_country", place: NORTHERN_IRELAND };
    }

    const districtCode = result.codes?.admin_district ?? null;

    // A postcode with no council is one postcodes.io has but cannot place:
    // a few are at sea or on a crown dependency. There is no city to file
    // it under, so it counts as not found and the business carries on with
    // what they typed.
    if (!districtCode || !result.admin_district || result.latitude === null || result.longitude === null) {
        return { ok: false, reason: "not_found" };
    }

    const lookup: PostcodeLookup = {
        country,
        postcode,
        outcode: outcodeOf(postcode),
        sector: sectorOf(postcode),
        latitude: result.latitude,
        longitude: result.longitude,
        districtCode,
        districtName: cleanDistrictName(result.admin_district),
        ward: result.admin_ward ?? null,
        builtUpArea: realPlaceName(result.bua),
        travelToWorkArea: realPlaceName(result.ttwa),
        parish: realPlaceName(result.parish),
        timeZone: timeZoneForCountry(country),
    };

    return { ok: true, lookup };
}

async function ask(path: string, init?: RequestInit) {
    try {
        return await fetch(`${ENDPOINT}${path}`, {
            ...init,
            signal: AbortSignal.timeout(TIMEOUT_MS),
            headers: { "content-type": "application/json", ...init?.headers },
        });
    } catch {
        // A timeout, a DNS failure, the service down. All the same answer:
        // nobody is blocked, the cron tries again.
        return null;
    }
}

// One postcode. Expects an already normalised postcode, as lookupPostcode()
// passes.
export async function lookupGb(postcode: string): Promise<LookupResult> {
    // Asked and answered before the network: a BT postcode is refused
    // whether or not the service is up.
    if (isNorthernIreland(postcode)) {
        return { ok: false, reason: "unsupported_country", place: NORTHERN_IRELAND };
    }

    const response = await ask(`/postcodes/${encodeURIComponent(postcode)}`);

    if (!response) return { ok: false, reason: "unavailable" };
    if (response.status === 404) return { ok: false, reason: "not_found" };
    if (!response.ok) return { ok: false, reason: "unavailable" };

    const body = (await response.json().catch(() => null)) as { result?: PostcodesIoResult } | null;

    if (!body?.result) return { ok: false, reason: "unavailable" };

    return readPostcodesIo(body.result);
}

// Up to BULK_LIMIT postcodes in one request, for the backfill script and
// the daily cron. Returns an answer for every postcode asked about, in the
// same order.
export async function lookupGbBulk(postcodes: string[]): Promise<LookupResult[]> {
    const answers = postcodes.map((postcode) =>
        isNorthernIreland(postcode)
            ? ({ ok: false, reason: "unsupported_country", place: NORTHERN_IRELAND } as LookupResult)
            : null,
    );

    const asking = postcodes.filter((_, index) => answers[index] === null);

    if (asking.length === 0) return answers as LookupResult[];

    const response = await ask("/postcodes", {
        method: "POST",
        body: JSON.stringify({ postcodes: asking }),
    });

    const body = response?.ok
        ? ((await response.json().catch(() => null)) as {
              result?: { query: string; result: PostcodesIoResult | null }[];
          } | null)
        : null;

    // The whole request failed, so every postcode in it is unanswered.
    if (!body?.result) {
        return answers.map((answer) => answer ?? ({ ok: false, reason: "unavailable" } as LookupResult));
    }

    const byQuery = new Map(body.result.map((row) => [row.query.replace(/\s/g, "").toUpperCase(), row.result]));

    return postcodes.map((postcode, index) => {
        if (answers[index]) return answers[index]!;

        const result = byQuery.get(postcode.replace(/\s/g, "").toUpperCase());

        return result ? readPostcodesIo(result) : ({ ok: false, reason: "not_found" } as LookupResult);
    });
}
