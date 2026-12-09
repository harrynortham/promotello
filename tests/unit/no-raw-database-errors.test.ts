import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";

import { whatWentWrong } from "@/lib/save-errors";

// H8. An offer from 18:00 until 09:00 failed on insert and the business
// read 'new row for relation "offers" violates check constraint
// "offers_availability_check"'. A Postgres message is written for
// whoever wrote the schema.

test("a check constraint failure becomes something to act on", () => {
    const said = whatWentWrong(
        {
            code: "23514",
            message:
                'new row for relation "offers" violates check constraint "offers_availability_check"',
        },
        "saving an offer",
    );

    assert.match(said, /days and times/);
    // Nothing of the database's own words.
    assert.doesNotMatch(said, /constraint|relation|new row/i);
});

test("the opening hours constraint says which screen it is about", () => {
    const said = whatWentWrong(
        { code: "23514", message: 'violates check constraint "business_hours_times_valid"' },
        "saving hours",
    );

    assert.match(said, /opening hours/);
});

test("an error nobody has mapped still says nothing was saved", () => {
    const said = whatWentWrong(
        { code: "XX000", message: "deadlock detected on relation offers_pkey" },
        "saving an offer",
    );

    assert.match(said, /didn't save/);
    assert.doesNotMatch(said, /deadlock|relation|pkey/i);
});

test("no error is no message", () => {
    assert.equal(whatWentWrong(null, "saving"), "");
});

// And the rule, enforced: nothing hands a driver's message to a person.
function filesUnder(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : filesUnder(full);

        return /\.tsx?$/.test(entry.name) ? [full] : [];
    });
}

test("no screen shows a database message as it came", () => {
    const raw: string[] = [];

    for (const file of [...filesUnder("app"), ...filesUnder("components")]) {
        const source = fs.readFileSync(file, "utf8");

        // Both shapes: the bare message, and the one with a fallback
        // behind ?? -- which is still the driver's words whenever there
        // are any, and is how the new-offer form slipped through.
        for (const [line] of source.matchAll(
            /set(?:Error|ErrorMessage|Message)\(\s*\w*(?:error|Error)\w*\??\.message\s*(?:\?\?[^)]*)?\)/g,
        )) {
            raw.push(`${file}: ${line}`);
        }
    }

    assert.deepEqual(
        raw,
        [],
        `these put a database message on screen; pass it through whatWentWrong() instead:\n${raw.join("\n")}`,
    );
});

// M9. Invented places are not listed on a customer-facing page. The
// rule lives in lib/listings.ts, which is what the homepage, /offers,
// /businesses, /explore, the area pages, the category pages, the
// customer dashboard and the "more like this" under an offer all read,
// so one exclusion covers every one of them.
test("the listings exclude invented places", async () => {
    const source = fs.readFileSync("lib/listings.ts", "utf8");

    // The offers listing filters in the query, because the join makes
    // it possible.
    assert.match(source, /\.eq\("businesses\.is_sample", false\)/);

    // The businesses listing filters after, beside the closed and
    // not-approved checks it already made.
    assert.match(source, /&& !row\.is_sample/);
});
