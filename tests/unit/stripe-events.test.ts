import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

// The listener is told which events to forward, and the CLI refuses to
// listen without being told. That list is written down twice -- in
// tests/stripe-listener.ts and in CLAUDE.md -- and the route is the
// only one that decides.
//
// Drift is quiet in the worst way: the listener forwards ten of eleven
// events, the eleventh never arrives, and the test that waits for it
// fails somewhere else entirely.
test("the listener forwards exactly what the webhook switches on", () => {
    const route = readFileSync("app/api/stripe/webhook/route.ts", "utf8");
    const handled = [...route.matchAll(/case "([a-z_.]+)":/g)].map((m) => m[1]).sort();

    assert.ok(handled.length > 0, "no case labels found in the webhook route");

    const listener = readFileSync("tests/stripe-listener.ts", "utf8");
    const block = listener.match(/const EVENTS = \[([\s\S]*?)\]/);

    assert.ok(block, "EVENTS not found in tests/stripe-listener.ts");

    const forwarded = [...block[1].matchAll(/"([a-z_.]+)"/g)].map((m) => m[1]).sort();

    assert.deepEqual(
        forwarded,
        handled,
        "tests/stripe-listener.ts and app/api/stripe/webhook/route.ts disagree about the events",
    );
});
