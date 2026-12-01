import assert from "node:assert/strict";
import { test } from "node:test";

import {
    byDay,
    dayHeading,
    rangeFor,
    scanLogCsv,
    timeOfDay,
    whatFrom,
    whenFrom,
    type ScanRow,
} from "@/lib/scan-log";
import { csvCell } from "@/lib/csv";

const TODAY = "2026-11-27"; // a Friday

test("the periods are the business's own days, and a week starts on Monday", () => {
    assert.deepEqual(rangeFor("today", TODAY), { from: TODAY, to: TODAY });
    assert.deepEqual(rangeFor("week", TODAY), { from: "2026-11-23", to: TODAY });
    assert.deepEqual(rangeFor("month", TODAY), { from: "2026-11-01", to: TODAY });
});

// "Pick dates" reads two days off the URL, where anybody can type
// anything.
test("picked dates are used, and nonsense falls back to today", () => {
    assert.deepEqual(
        rangeFor("dates", TODAY, { from: "2026-11-01", to: "2026-11-15" }),
        { from: "2026-11-01", to: "2026-11-15" },
    );

    // Back to front is a typo, not a question.
    assert.deepEqual(
        rangeFor("dates", TODAY, { from: "2026-11-15", to: "2026-11-01" }),
        { from: "2026-11-01", to: "2026-11-15" },
    );

    // Missing, malformed, or an injection attempt: today, not a crash.
    assert.deepEqual(rangeFor("dates", TODAY, {}), { from: TODAY, to: TODAY });
    assert.deepEqual(
        rangeFor("dates", TODAY, { from: "yesterday", to: "'; drop table" }),
        { from: TODAY, to: TODAY },
    );
});

test("the day heading names today, says yesterday, then gives the date", () => {
    assert.equal(dayHeading("2026-11-27", TODAY), "Today, Friday 27 November");
    assert.equal(dayHeading("2026-11-26", TODAY), "Yesterday");
    assert.equal(dayHeading("2026-11-24", TODAY), "Tuesday 24 November");
});

test("times read as somebody would say them, in London", () => {
    assert.equal(timeOfDay("2026-11-27T10:42:00Z"), "10:42am");
    assert.equal(timeOfDay("2026-11-27T16:20:00Z"), "4:20pm");
});

const row = (over: Partial<ScanRow> = {}): ScanRow => ({
    kind: "stamp",
    id: "1",
    at: "2026-11-27T10:31:00Z",
    who: "Tom",
    what: "Stamp 6 of 8",
    scanned_by: "Sam",
    taken_back_at: null,
    taken_back_by: null,
    ...over,
});

test("the log groups by day, newest first", () => {
    const days = byDay([
        row({ id: "1", at: "2026-11-26T16:20:00Z" }),
        row({ id: "2", at: "2026-11-27T10:31:00Z" }),
        row({ id: "3", at: "2026-11-27T09:15:00Z" }),
    ]);

    assert.deepEqual(days.map((d) => d.day), ["2026-11-27", "2026-11-26"]);
    assert.equal(days[0].rows.length, 2);
});

test("an unknown filter falls back to the default", () => {
    assert.equal(whenFrom("week"), "week");
    assert.equal(whenFrom("nonsense"), "today");
    assert.equal(whatFrom("rewards"), "rewards");
    assert.equal(whatFrom(undefined), "everything");
});

// A spreadsheet of customer names is opened in Excel, which runs
// anything beginning with = as a formula.
test("a name that looks like a formula is not one", () => {
    assert.equal(csvCell("=1+1"), `"'=1+1"`);
    assert.equal(csvCell("@here"), `"'@here"`);
    assert.equal(csvCell(null), `""`);
    assert.equal(csvCell('Si"obhan'), `"Si""obhan"`);
});

test("the spreadsheet says what the page says, and nothing more", () => {
    const csv = scanLogCsv([row(), row({ kind: "offer", what: "Free flat white", scanned_by: null })]);
    const [head, first, second] = csv.split("\r\n");

    assert.equal(head, `"Date","Time","Customer","What","Kind","Scanned by","Taken back"`);
    assert.equal(first, `"2026-11-27","10:31am","Tom","Stamp 6 of 8","Stamp","Sam",""`);

    // Nobody recorded: left blank rather than guessed at.
    assert.equal(second.endsWith(`"Offer","",""`), true);
    assert.equal(csv.includes("@"), false);
});

test("a scan taken back says so in the file", () => {
    const csv = scanLogCsv([row({ taken_back_at: "2026-11-27T11:00:00Z", taken_back_by: "Jo" })]);

    assert.equal(csv.endsWith(`"Taken back by Jo"`), true);
});
