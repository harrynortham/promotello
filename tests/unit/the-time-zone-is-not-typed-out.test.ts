import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { DEFAULT_TIME_ZONE, timeZoneFor } from "@/lib/time-zone";
import { openingLabel } from "@/lib/business-hours";

// "Europe/London" was typed about a hundred times across the app and the
// migrations. Every one was a place somebody would have to find and
// understand before Promotello could be anywhere else -- and most of them
// were right by accident rather than on purpose: an admin page and a
// shop's opening hours are different questions that happened to share an
// answer (docs/COUNTRIES.md).
//
// So: no file under app, lib or components names a time zone as a
// literal. Use timeZoneFor() for a time that belongs to one business, and
// DEFAULT_TIME_ZONE for one that belongs to us.

const roots = ["app", "lib", "components"];
const SKIP = /node_modules|\.next/;

// Where the constant itself lives, and comments explaining the rule.
const ALLOWED = new Set(["lib/time-zone.ts"]);

function filesUnder(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
        const path = join(dir, entry);

        if (SKIP.test(path)) return [];
        if (statSync(path).isDirectory()) return filesUnder(path);

        return /\.tsx?$/.test(path) ? [path] : [];
    });
}

test("no time zone is typed out under app, lib or components", () => {
    const offenders: string[] = [];

    for (const root of roots) {
        for (const path of filesUnder(root)) {
            if (ALLOWED.has(path)) continue;

            readFileSync(path, "utf8")
                .split("\n")
                .forEach((line, index) => {
                    // A comment may name it; code may not.
                    const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");

                    if (/["'`][A-Za-z]+\/[A-Za-z_]+["'`]/.test(code) && /Europe\/London|UTC\//.test(code)) {
                        offenders.push(`${path}:${index + 1} ${line.trim()}`);
                    }
                });
        }
    }

    assert.deepEqual(offenders, [], `use DEFAULT_TIME_ZONE or timeZoneFor():\n${offenders.join("\n")}`);
});

test("the default is where Promotello is run from", () => {
    assert.equal(DEFAULT_TIME_ZONE, "Europe/London");
});

test("a business's time zone comes from its location, and falls back to ours", () => {
    assert.equal(timeZoneFor({ time_zone: "Europe/Dublin" }), "Europe/Dublin");
    assert.equal(timeZoneFor({ business_locations: [{ time_zone: "America/New_York" }] }), "America/New_York");
    assert.equal(timeZoneFor({ business_locations: { time_zone: "Europe/Paris" } }), "Europe/Paris");

    // A location saved before its postcode was looked up, a business with
    // no location at all, and nothing passed: all ours.
    assert.equal(timeZoneFor({ business_locations: [{ time_zone: null }] }), DEFAULT_TIME_ZONE);
    assert.equal(timeZoneFor({ business_locations: [] }), DEFAULT_TIME_ZONE);
    assert.equal(timeZoneFor({}), DEFAULT_TIME_ZONE);
    assert.equal(timeZoneFor(null), DEFAULT_TIME_ZONE);
    // Whitespace is not a time zone.
    assert.equal(timeZoneFor({ time_zone: "   " }), DEFAULT_TIME_ZONE);
});

// The promise this whole phase rests on: a business in Great Britain sees
// exactly what it saw before.
test("a UK business's opening hours read the same as they always did", () => {
    const hours = [
        { day_of_week: 1, is_closed: false, opens_at: "09:00", closes_at: "17:00" },
        { day_of_week: 2, is_closed: false, opens_at: "09:00", closes_at: "17:00" },
        { day_of_week: 3, is_closed: false, opens_at: "09:00", closes_at: "17:00" },
        { day_of_week: 4, is_closed: false, opens_at: "09:00", closes_at: "17:00" },
        { day_of_week: 5, is_closed: false, opens_at: "09:00", closes_at: "17:00" },
        { day_of_week: 6, is_closed: true, opens_at: null, closes_at: null },
        { day_of_week: 0, is_closed: true, opens_at: null, closes_at: null },
    ];

    // A Tuesday at 10am and 6pm UK time, in UTC.
    for (const at of ["2026-12-01T10:00:00Z", "2026-12-01T18:00:00Z", "2026-07-01T09:00:00Z"]) {
        const now = new Date(at);

        assert.equal(
            openingLabel(hours, now, DEFAULT_TIME_ZONE),
            openingLabel(hours, now),
            `${at} should read the same with the default passed and left out`,
        );
    }

    // And it really is reading the time zone rather than ignoring it: the
    // same instant is the middle of the night in Auckland.
    const summerEvening = new Date("2026-07-01T16:00:00Z");

    assert.notEqual(
        openingLabel(hours, summerEvening, "Pacific/Auckland"),
        openingLabel(hours, summerEvening, DEFAULT_TIME_ZONE),
    );
});

// The database asks the same two questions, and has to answer them the
// same way. Checked by reading the migration, because the alternative is
// a database in the unit tests.
test("the database takes a time zone for both schedule questions", () => {
    const migration = readFileSync(
        "supabase/migrations/20270511090000_a_shop_keeps_its_own_time.sql",
        "utf8",
    );

    for (const fn of ["offer_schedule_open", "offer_available_now"]) {
        assert.ok(
            migration.includes(`in_time_zone text default '${DEFAULT_TIME_ZONE}'`),
            `${fn} should default to ${DEFAULT_TIME_ZONE}`,
        );
        assert.ok(
            migration.includes(`drop function if exists public.${fn}(smallint[], time, time);`),
            `the three-argument ${fn} should be dropped, not left alongside`,
        );
    }

    // And all three callers pass the shop's own, rather than leaning on
    // the default the arguments were given to keep old calls working.
    const passing = migration.match(/public\.location_time_zone\([a-z_]+\.business_id\)/g) ?? [];

    assert.equal(passing.length, 3, "all three callers should pass the shop's own time zone");
});
