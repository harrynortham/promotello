import assert from "node:assert/strict";
import { test } from "node:test";

import { cardsFrom, distanceKm, suggestFor, type SortedElsewhere, type UnsortedRow } from "@/lib/to-sort";

// The suggestions on To sort (docs/UK-WIDE-SORTING.md, mockup 194).
// Each is only ever a button: nothing here files anything.

const BRISTOL_CENTRE = { city_id: "c-bristol", name: "Bristol", latitude: 51.4545, longitude: -2.5879 };

const row = (over: Partial<UnsortedRow> = {}): UnsortedRow => ({
    town: "Fishponds",
    district_code: "E06000023",
    district_name: "Bristol",
    built_up_area: "Kingswood and Fishponds",
    travel_to_work_area: "Bristol",
    latitude: 51.48,
    longitude: -2.51,
    business_name: "Pond Life Coffee",
    postcode: "BS16 3QT",
    first_seen: "2026-12-01T00:00:00Z",
    ...over,
});

const kingswood: SortedElsewhere = {
    name_key: "kingswood",
    example_name: "Kingswood",
    district_code: "E06000025",
    district_name: "South Gloucestershire",
    city_id: "c-bristol",
    city_name: "Bristol",
    area_id: null,
    area_name: null,
    built_up_area: "Kingswood and Fishponds",
};

test("a name in the same built-up area as one already sorted takes its town", () => {
    const suggestion = suggestFor(
        { name: "Fishponds", district_name: "Bristol" },
        { builtUpArea: "Kingswood and Fishponds", latitude: 51.48, longitude: -2.51 },
        [kingswood],
        [BRISTOL_CENTRE],
    );

    assert.equal(suggestion!.kind, "town");
    assert.match(suggestion!.why, /same built-up area/);
    assert.match(suggestion!.why, /already in Bristol/);
});

test("a name that is already an area of a town is suggested as that area", () => {
    const clifton: SortedElsewhere = {
        ...kingswood,
        name_key: "clifton",
        example_name: "Clifton",
        built_up_area: "Bristol",
        area_id: "a-clifton",
        area_name: "Clifton",
    };

    const suggestion = suggestFor(
        { name: "Clifton Village", district_name: "Bristol" },
        { builtUpArea: null, latitude: 51.45, longitude: -2.62 },
        [clifton],
        [BRISTOL_CENTRE],
    );

    // "Clifton Village" is not "Clifton", so this one falls through to
    // the distance rule -- which is right, and is why the area rule
    // compares names rather than guessing.
    assert.equal(suggestion!.kind, "town");

    const exact = suggestFor(
        { name: "Clifton", district_name: "Bristol" },
        { builtUpArea: null, latitude: 51.45, longitude: -2.62 },
        [clifton],
        [BRISTOL_CENTRE],
    );

    assert.equal(exact!.kind, "area");
    assert.match(exact!.why, /already an area of Bristol/);
});

test("a town centre within 10 km is suggested, and further away is a new town", () => {
    const near = suggestFor(
        { name: "Bedminster", district_name: "Bristol" },
        { builtUpArea: null, latitude: 51.44, longitude: -2.6 },
        [],
        [BRISTOL_CENTRE],
    );

    assert.equal(near!.kind, "town");
    assert.match(near!.why, /km from Bristol's centre/);

    // Thornbury, 17 km out.
    const far = suggestFor(
        { name: "Thornbury", district_name: "South Gloucestershire" },
        { builtUpArea: "Thornbury", latitude: 51.61, longitude: -2.52 },
        [],
        [BRISTOL_CENTRE],
    );

    assert.equal(far!.kind, "new");
    assert.match(far!.why, /A new town: Thornbury/);
    assert.match(far!.why, /own built-up area/);
});

test("the same name under another council is flagged, not merged", () => {
    const cards = cardsFrom(
        [row({ town: "Kingswood", district_code: "X99", district_name: "Reigate and Banstead", built_up_area: null, latitude: 51.28, longitude: -0.19 })],
        [kingswood],
        [BRISTOL_CENTRE],
    );

    assert.equal(cards.length, 1);
    // Sorted elsewhere, under a different council: a separate choice.
    assert.equal(cards[0].elsewhere!.district_name, "South Gloucestershire");
    assert.equal(cards[0].elsewhere!.city_name, "Bristol");
});

test("one card per name and council, most businesses first then oldest", () => {
    const cards = cardsFrom(
        [
            row({ town: "Fishponds", business_name: "Pond Life Coffee" }),
            // The same name typed differently is the same card.
            row({ town: "fishponds", business_name: "Fishponds Florist", postcode: "BS16 3HH" }),
            row({
                town: "Thornbury",
                business_name: "Castle Street Barbers",
                district_code: "E06000025",
                district_name: "South Gloucestershire",
                first_seen: "2026-11-01T00:00:00Z",
            }),
        ],
        [],
        [BRISTOL_CENTRE],
    );

    assert.equal(cards.length, 2);
    // Two businesses beats one, even though Thornbury is older.
    assert.equal(cards[0].name, "Fishponds");
    assert.equal(cards[0].businesses.length, 2);
    assert.deepEqual(cards[0].variants, ["fishponds"]);
    assert.equal(cards[1].name, "Thornbury");
});

test("distance is in whole kilometres, and unknown where a point is missing", () => {
    assert.equal(distanceKm({ latitude: 51.45, longitude: -2.58 }, BRISTOL_CENTRE), 1);
    assert.equal(distanceKm({ latitude: null, longitude: null }, BRISTOL_CENTRE), null);
});
