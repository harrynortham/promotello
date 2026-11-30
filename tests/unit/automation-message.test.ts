import assert from "node:assert/strict";
import { test } from "node:test";

import {
    MESSAGE_MAX,
    MESSAGE_MIN,
    fillIn,
    whatIsWrongWith,
} from "@/lib/automation-message";

test("a message of the right length with known placeholders is fine", () => {
    assert.equal(
        whatIsWrongWith("Welcome to {business}. {stamps left} more and the next one's on the house."),
        null,
    );
});

test("too short and too long are each said plainly", () => {
    assert.match(whatIsWrongWith("Hi there")!, /bit short/);
    assert.match(whatIsWrongWith("a".repeat(MESSAGE_MAX + 1))!, /too long/);
    assert.equal(whatIsWrongWith("a".repeat(MESSAGE_MIN)), null);
    assert.equal(whatIsWrongWith("a".repeat(MESSAGE_MAX)), null);
});

test("an unknown placeholder is named, with the ones that work", () => {
    const wrong = whatIsWrongWith("Hello {customer}, your reward is waiting for you now.");

    assert.match(wrong!, /\{customer\}/);
    assert.match(wrong!, /\{business\}/);
});

test("the values go in", () => {
    assert.equal(
        fillIn("Welcome to {business}. {stamps left} more for {reward}.", {
            business: "Odd Sock Coffee",
            "stamps left": "7",
            reward: "a free coffee",
        }),
        "Welcome to Odd Sock Coffee. 7 more for a free coffee.",
    );
});

// A hole in a sentence is worse than a shorter sentence.
test("a placeholder with no value leaves no hole behind", () => {
    assert.equal(
        fillIn("New at {business}: {offer}. Grab it.", { business: "Odd Sock Coffee" }),
        "New at Odd Sock Coffee:. Grab it.",
    );
});

test("spacing is tidied where a value was missing", () => {
    assert.equal(fillIn("Come in for {reward} today.", {}), "Come in for today.");
});

// The business writes the line; it does not write the email.
test("whatever they type is just text", () => {
    const sneaky = "<script>alert(1)</script> and a nice long message for you today";

    assert.equal(whatIsWrongWith(sneaky), null);
    assert.equal(fillIn(sneaky, {}), sneaky);
});
