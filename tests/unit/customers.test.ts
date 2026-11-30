import assert from "node:assert/strict";
import { test } from "node:test";

import {
    csvCell,
    customersCsv,
    filterFrom,
    joinedLine,
    lastVisitLine,
    type Person,
} from "@/lib/customers";

const NOW = new Date("2026-11-30T12:00:00Z");

test("joined says this week, or the month, and never the day", () => {
    assert.equal(joinedLine("2026-11-28T09:00:00Z", NOW), "Joined this week");
    assert.equal(joinedLine("2026-11-23T09:00:00Z", NOW), "Joined this week");
    assert.equal(joinedLine("2026-11-01T09:00:00Z", NOW), "Joined in November");
    assert.equal(joinedLine("2026-09-14T09:00:00Z", NOW), "Joined in September");
});

test("the last visit reads the way somebody would say it", () => {
    assert.equal(lastVisitLine("2026-11-30T09:00:00Z", NOW), "Today");
    assert.equal(lastVisitLine("2026-11-29T09:00:00Z", NOW), "Yesterday");
    assert.equal(lastVisitLine("2026-11-27T09:00:00Z", NOW), "3 days ago");
    assert.equal(lastVisitLine("2026-11-23T09:00:00Z", NOW), "1 week ago");
    assert.equal(lastVisitLine("2026-11-09T09:00:00Z", NOW), "3 weeks ago");
    assert.equal(lastVisitLine("2026-09-30T09:00:00Z", NOW), "2 months ago");
});

// Somebody who joined and never came back is the person a business
// most wants to find. "Never" reads like a judgement on them.
test("somebody who has never been in is said kindly", () => {
    assert.equal(lastVisitLine(null, NOW), "Not been in yet");
});

test("an unknown filter falls back to everyone", () => {
    assert.equal(filterFrom("quiet"), "quiet");
    assert.equal(filterFrom("nonsense"), "everyone");
    assert.equal(filterFrom(undefined), "everyone");
});

// A spreadsheet of customer names is opened in Excel, and Excel runs
// anything starting with = as a formula.
test("a name that looks like a formula is not one", () => {
    assert.equal(csvCell("=1+1"), `"'=1+1"`);
    assert.equal(csvCell("+44 7700"), `"'+44 7700"`);
    assert.equal(csvCell("-5"), `"'-5"`);
    assert.equal(csvCell("@here"), `"'@here"`);
    assert.equal(csvCell("Chris"), `"Chris"`);
});

test("a quote in a name does not break the row", () => {
    assert.equal(csvCell('Si"obhan'), `"Si""obhan"`);
});

const person = (over: Partial<Person> = {}): Person => ({
    name: "Chris",
    connection: "card",
    joined: "2026-09-14T09:00:00Z",
    stamps: 8,
    stamps_required: 8,
    last_visit: "2026-11-30T09:00:00Z",
    reward_ready: true,
    nearly_there: false,
    gone_quiet: false,
    ...over,
});

test("the spreadsheet has the columns the list shows, and nothing else", () => {
    const csv = customersCsv([person()], NOW);
    const [head, row] = csv.split("\r\n");

    assert.equal(head, `"Name","Connection","Joined","Stamps","Last visit","State"`);
    assert.equal(row, `"Chris","Stamp card","Joined in September","8 of 8","Today","Reward ready"`);

    // Nothing that could identify them beyond a first name.
    for (const leak of ["@", "email", "phone", "uuid", "-4"]) {
        assert.equal(csv.includes(leak), false, `the file should not contain ${leak}`);
    }
});

test("one state per row, most urgent first", () => {
    const rows = customersCsv(
        [
            person({ name: "Tom", reward_ready: false, nearly_there: true, stamps: 7 }),
            person({ name: "Jo", reward_ready: false, nearly_there: false, gone_quiet: true, stamps: 1 }),
            person({ name: "Mei", reward_ready: false, nearly_there: false, stamps: 2 }),
        ],
        NOW,
    ).split("\r\n");

    assert.equal(rows[1].endsWith(`"Nearly there"`), true);
    assert.equal(rows[2].endsWith(`"Gone quiet"`), true);
    assert.equal(rows[3].endsWith(`""`), true);
});
