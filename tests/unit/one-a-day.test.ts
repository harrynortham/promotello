import assert from "node:assert/strict";
import { test } from "node:test";

import { londonDay, oneADay, type Nudge } from "@/lib/one-a-day";

const nudge = (over: Partial<Nudge<string>> = {}): Nudge<string> => ({
    recipient: "priya@example.test",
    businessId: "odd-sock",
    hasReward: false,
    stillTrue: true,
    payload: "a message",
    ...over,
});

test("one nudge goes, and that is that", () => {
    const { send, hold, drop } = oneADay([nudge()], new Set());

    assert.equal(send.length, 1);
    assert.equal(hold.length, 0);
    assert.equal(drop.length, 0);
});

// The whole point: two due on the same morning.
test("two from the same business on the same day: one goes, one waits", () => {
    const { send, hold } = oneADay(
        [nudge({ payload: "nearly there" }), nudge({ payload: "we miss you" })],
        new Set(),
    );

    assert.equal(send.length, 1);
    assert.equal(hold.length, 1);
});

test("the one with a reward goes first", () => {
    const { send, hold } = oneADay(
        [
            nudge({ payload: "nearly there", hasReward: false }),
            nudge({ payload: "birthday", hasReward: true }),
        ],
        new Set(),
    );

    assert.equal(send[0].payload, "birthday");
    assert.equal(hold[0].payload, "nearly there");
});

test("two businesses are two different days' worth", () => {
    const { send, hold } = oneADay(
        [nudge({ businessId: "odd-sock" }), nudge({ businessId: "little-loaf" })],
        new Set(),
    );

    assert.equal(send.length, 2);
    assert.equal(hold.length, 0);
});

test("two people at one business both hear", () => {
    const { send } = oneADay(
        [nudge({ recipient: "priya@example.test" }), nudge({ recipient: "dan@example.test" })],
        new Set(),
    );

    assert.equal(send.length, 2);
});

test("somebody already written to today waits until tomorrow", () => {
    const { send, hold } = oneADay([nudge()], new Set(["odd-sock:priya@example.test"]));

    assert.equal(send.length, 0);
    assert.equal(hold.length, 1);
});

// Held, then no longer true: dropped rather than sent late.
test("a held nudge that stopped being true is dropped, not sent", () => {
    const { send, hold, drop } = oneADay(
        [nudge({ payload: "nearly there", stillTrue: false })],
        new Set(),
    );

    assert.equal(send.length, 0);
    assert.equal(hold.length, 0);
    assert.deepEqual(drop.map((one) => one.payload), ["nearly there"]);
});

test("a dropped one does not use up the day", () => {
    const { send } = oneADay(
        [
            nudge({ payload: "stale", stillTrue: false }),
            nudge({ payload: "still true", stillTrue: true }),
        ],
        new Set(),
    );

    assert.deepEqual(send.map((one) => one.payload), ["still true"]);
});

// The day is the reader's, not the server's.
test("the day is London's", () => {
    // Ten past midnight BST is the 5th in London and the 4th in UTC.
    assert.equal(londonDay("2026-07-04T23:10:00Z"), "2026-07-05");
    assert.equal(londonDay("2026-01-04T23:10:00Z"), "2026-01-04");
});
