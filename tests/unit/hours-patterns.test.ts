import assert from "node:assert/strict";
import { test } from "node:test";

import {
    hoursRowsFor,
    patternOf,
    spreadHours,
    type DayValues,
} from "@/lib/business-hours";

const week = (): DayValues[] =>
    Array.from({ length: 7 }, () => ({ status: "" as const, opensAt: "", closesAt: "" }));

// The patterns are a quicker way to type the same seven rows. What
// comes out still has to be a week the existing form and the existing
// table both accept -- that is the whole point of them.
test("same every day fills all seven", () => {
    const days = spreadHours("same", { weekday: { opensAt: "08:00", closesAt: "17:00" } }, week());

    assert.equal(days.length, 7);
    for (const day of days) {
        assert.equal(day.status, "open");
        assert.equal(day.opensAt, "08:00");
    }
});

test("weekdays and weekends splits five and two", () => {
    const days = spreadHours(
        "split",
        { weekday: { opensAt: "08:00", closesAt: "17:00" }, weekend: { opensAt: "09:00", closesAt: "16:00" } },
        week(),
    );

    assert.equal(days[0].opensAt, "08:00");
    assert.equal(days[4].opensAt, "08:00");
    assert.equal(days[5].opensAt, "09:00");
    assert.equal(days[6].closesAt, "16:00");
});

// A place shut at the weekend says so rather than leaving two days
// blank, which the form would refuse.
test("no weekend times means closed, not unset", () => {
    const days = spreadHours("split", { weekday: { opensAt: "09:00", closesAt: "17:00" }, weekend: null }, week());

    assert.equal(days[5].status, "closed");
    assert.equal(days[6].status, "closed");
});

test("each day on its own leaves what they typed alone", () => {
    const current = week();
    current[2] = { status: "open", opensAt: "10:00", closesAt: "14:00" };

    assert.deepEqual(spreadHours("each", { weekday: { opensAt: "08:00", closesAt: "17:00" } }, current), current);
});

// Somebody coming back to a page that already has hours should land
// on the button that describes them.
test("a week knows which pattern it is", () => {
    assert.equal(patternOf(spreadHours("same", { weekday: { opensAt: "08:00", closesAt: "17:00" } }, week())), "same");
    assert.equal(
        patternOf(
            spreadHours(
                "split",
                { weekday: { opensAt: "08:00", closesAt: "17:00" }, weekend: { opensAt: "09:00", closesAt: "16:00" } },
                week(),
            ),
        ),
        "split",
    );

    const odd = spreadHours("same", { weekday: { opensAt: "08:00", closesAt: "17:00" } }, week());
    odd[3] = { status: "open", opensAt: "11:00", closesAt: "15:00" };
    assert.equal(patternOf(odd), "each");
});

// Still the same rows in the same table.
test("a spread week is a week the table accepts", () => {
    const rows = hoursRowsFor("b1", spreadHours("same", { weekday: { opensAt: "08:00", closesAt: "17:00" } }, week()));

    assert.equal(rows.length, 7);
    assert.equal(rows[0].business_id, "b1");
    assert.equal(rows[0].is_closed, false);
    assert.equal(rows[0].opens_at, "08:00");
});
