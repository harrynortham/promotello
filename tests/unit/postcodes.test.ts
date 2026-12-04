import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

import { cleanDistrictName, isNorthernIreland, readPostcodesIo, GB_ATTRIBUTION } from "@/lib/places/gb";
import { lookupProblem } from "@/lib/places/index";
import { DEFAULT_COUNTRY, isCountry, normalisePostcode, outcodeOf, sectorOf } from "@/lib/places/postcodes";

// postcodes.io's real answers, saved so these tests never touch a network.
// Refresh them by re-running the fetch in the Phase 2 commit, not by hand.
function fixture(name: string) {
    const body = JSON.parse(readFileSync(`tests/fixtures/postcodes-io/${name}.json`, "utf8"));
    return body.result;
}

test("a postcode is written the way people write it, or not read at all", () => {
    assert.equal(normalisePostcode("GB", "bs78aa"), "BS7 8AA");
    assert.equal(normalisePostcode("GB", "  BS7   8AA "), "BS7 8AA");
    assert.equal(normalisePostcode("GB", "w1a1aa"), "W1A 1AA");
    // An outcode on its own is not an address, however often it is quoted.
    assert.equal(normalisePostcode("GB", "BS7"), null);
    assert.equal(normalisePostcode("GB", ""), null);
    assert.equal(normalisePostcode("GB", null), null);
    assert.equal(normalisePostcode("GB", "SW1A 1AA!"), null);
});

test("the two halves of a postcode", () => {
    assert.equal(outcodeOf("BS7 8AA"), "BS7");
    assert.equal(sectorOf("BS7 8AA"), "BS7 8");
    assert.equal(sectorOf("W1A 1AA"), "W1A 1");
});

test("only countries with an adapter are countries", () => {
    assert.equal(isCountry("GB"), true);
    assert.equal(isCountry("US"), false);
    assert.equal(isCountry(""), false);
    assert.equal(DEFAULT_COUNTRY, "GB");
});

// The database files locations, so its rule is the one that decides. The
// browser's copy exists to answer before the save, and the two disagreeing
// would mean a form that accepts what the database then refuses.
test("the browser and the database normalise a postcode the same way", () => {
    const migration = readFileSync("supabase/migrations/20270507090000_one_answer_per_postcode.sql", "utf8");
    const inSql = migration.match(/compact ~ '(\^.+\$)'/)?.[1];

    assert.ok(inSql, "the migration should hold the pattern in a ~ comparison");

    const pattern = new RegExp(inSql);

    // Both are given the compact form, which is what the pattern is written
    // against: putting the space in is the half each does for itself.
    const compacts = ["BS78AA", "W1A1AA", "SW1A1AA", "BT11AA", "G21BX", "EC1A1BB", "BS7", "BS78A", "12345", ""];

    for (const compact of compacts) {
        assert.equal(pattern.test(compact), normalisePostcode("GB", compact) !== null, compact);
    }

    // And the pattern really does tell the two groups apart, so the loop
    // above isn't passing because everything fails.
    assert.ok(compacts.some((compact) => pattern.test(compact)));
    assert.ok(compacts.some((compact) => !pattern.test(compact)));
});

test("a council is named the way people say it", () => {
    assert.equal(cleanDistrictName("Bristol, City of"), "Bristol");
    assert.equal(cleanDistrictName("Kingston upon Hull, City of"), "Kingston upon Hull");
    assert.equal(cleanDistrictName("Herefordshire, County of"), "Herefordshire");
    // Everything else is left as ONS has it, and renamed on the cities page
    // if anybody minds.
    assert.equal(cleanDistrictName("Bath and North East Somerset"), "Bath and North East Somerset");
    assert.equal(cleanDistrictName("South Gloucestershire"), "South Gloucestershire");
    assert.equal(cleanDistrictName("City of Edinburgh"), "City of Edinburgh");
});

test("Bristol's own postcode reads as Bristol", () => {
    const answer = readPostcodesIo(fixture("bristol"));

    assert.ok(answer.ok);
    assert.deepEqual(answer.lookup, {
        country: "GB",
        postcode: "BS7 8AA",
        outcode: "BS7",
        sector: "BS7 8",
        latitude: 51.470761,
        longitude: -2.593052,
        districtCode: "E06000023",
        districtName: "Bristol",
        ward: "Ashley",
        builtUpArea: "Bristol",
        travelToWorkArea: "Bristol",
        // "Bristol, City of, unparished area" is postcodes.io saying
        // there is no parish, so it is read as none.
        parish: null,
        timeZone: "Europe/London",
    });
});

// The three the suggestions on To sort are built from
// (docs/UK-WIDE-SORTING.md). None of them files anything, and the
// built-up area is the one that tells a suburb from a town inside one
// council: Kingswood's is not Bristol's.
test("the lookup also reads the built-up area, the travel-to-work area and the parish", () => {
    const kingswood = readPostcodesIo(fixture("kingswood"));
    const keynsham = readPostcodesIo(fixture("keynsham"));
    const leeds = readPostcodesIo(fixture("leeds"));

    assert.ok(kingswood.ok && keynsham.ok && leeds.ok);

    assert.equal(kingswood.lookup.builtUpArea, "Kingswood and Fishponds");
    assert.equal(kingswood.lookup.travelToWorkArea, "Bristol");
    assert.equal(kingswood.lookup.parish, "Kingswood");

    assert.equal(keynsham.lookup.builtUpArea, "Keynsham");
    assert.equal(keynsham.lookup.travelToWorkArea, "Bristol");

    // "Leeds, unparished area" is an absence, not a parish called that.
    assert.equal(leeds.lookup.parish, null);
});

// The case the whole model turns on. BS15 is a Bristol postcode to anybody
// who lives there, and half of it is a different council: BS15 1AD is South
// Gloucestershire, BS15 1AF is Bristol. No list of postcode districts can
// be right about this, which is why there isn't one any more.
test("a Kingswood postcode is South Gloucestershire, whatever the BS says", () => {
    const answer = readPostcodesIo(fixture("kingswood"));

    assert.ok(answer.ok);
    assert.equal(answer.lookup.postcode, "BS15 1AD");
    assert.equal(answer.lookup.districtCode, "E06000025");
    assert.equal(answer.lookup.districtName, "South Gloucestershire");
    assert.equal(answer.lookup.ward, "Kingswood");
});

test("Keynsham is Bath and North East Somerset, which the cities page can rename", () => {
    const answer = readPostcodesIo(fixture("keynsham"));

    assert.ok(answer.ok);
    assert.equal(answer.lookup.districtName, "Bath and North East Somerset");
});

test("a Leeds postcode is Leeds, with nobody having added Leeds", () => {
    const answer = readPostcodesIo(fixture("leeds"));

    assert.ok(answer.ok);
    assert.equal(answer.lookup.districtName, "Leeds");
    assert.equal(answer.lookup.districtCode, "E08000035");
});

// The service answers for Belfast. The licence is the reason we don't.
test("Northern Ireland is refused, not filed", () => {
    assert.equal(isNorthernIreland("BT1 1AA"), true);
    assert.equal(isNorthernIreland("BS7 8AA"), false);

    const answer = readPostcodesIo(fixture("belfast"));

    assert.equal(answer.ok, false);
    assert.ok(!answer.ok);
    assert.equal(answer.reason, "unsupported_country");
    assert.equal(answer.place, "Northern Ireland");
});

test("a postcode with no council counts as not found", () => {
    const answer = readPostcodesIo({ ...fixture("bristol"), admin_district: null, codes: {} });

    assert.ok(!answer.ok);
    assert.equal(answer.reason, "not_found");
});

// The form answers before the save and the database answers on the save.
// A business reading two different sentences about the same postcode would
// not know which one to believe.
test("the form and the database refuse Northern Ireland in the same words", () => {
    const migration = readFileSync("supabase/migrations/20270508090000_a_city_makes_itself.sql", "utf8");

    assert.ok(
        migration.includes("'Promotello isn''t in '"),
        "the migration should build the message from the place's name",
    );
    assert.ok(migration.includes("then 'Northern Ireland'"), "the migration should name Northern Ireland");
    assert.equal(
        lookupProblem({ reason: "unsupported_country", place: "Northern Ireland" }),
        "Promotello isn't in Northern Ireland yet.",
    );
});

test("the attribution is the whole of what postcodes.io asks for", () => {
    for (const owed of ["OS data", "Royal Mail", "National Statistics", "Crown copyright", "database right"]) {
        assert.ok(GB_ATTRIBUTION.includes(owed), owed);
    }
});

// Only one of the four is the business's mistake, and only that one is an
// error. The other three are things we say and carry on.
test("what a failed lookup says", () => {
    assert.match(lookupProblem({ reason: "invalid" }), /^Enter a full postcode/);
    assert.equal(
        lookupProblem({ reason: "unsupported_country", place: "Northern Ireland" }),
        "Promotello isn't in Northern Ireland yet.",
    );
    assert.match(lookupProblem({ reason: "not_found" }), /fill in your town and area below\.$/);
    assert.match(lookupProblem({ reason: "unavailable" }), /fill in your town and area below\.$/);
    // Never an apology, never "your area", and never a reason the reader
    // did not ask for (docs/VOICE.md).
    for (const reason of ["invalid", "not_found", "unsupported_country", "unavailable"] as const) {
        assert.doesNotMatch(lookupProblem({ reason, place: "X" }), /sorry|your area|postcodes\.io/i);
    }
});
