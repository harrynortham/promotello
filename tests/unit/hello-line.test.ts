import assert from "node:assert/strict";
import { test } from "node:test";

import { helloLine } from "@/lib/hello-line";

// One line for each thing the morning can be, and the order they are
// asked in: what happened today beats what is live, and what is live
// beats a page with nothing on it.

test("somebody came in, and the number is the point", () => {
    assert.equal(
        helloLine({ cameInToday: 11, somethingLive: true, pageIsLive: true }),
        "11 people came in because of you. Nice one.",
    );
});

test("one person is a person, not 1 people", () => {
    assert.equal(
        helloLine({ cameInToday: 1, somethingLive: true, pageIsLive: true }),
        "1 person came in because of you. Nice one.",
    );
});

test("something to use, but nobody has yet", () => {
    assert.equal(
        helloLine({ cameInToday: 0, somethingLive: true, pageIsLive: true }),
        "Doors open. Let's get some people in.",
    );
});

test("a live page with nothing on it gets the nudge", () => {
    assert.equal(
        helloLine({ cameInToday: 0, somethingLive: false, pageIsLive: true }),
        "Nothing live yet. Give them a reason to pop in.",
    );
});

test("and before the page is live, the plainest one", () => {
    assert.equal(
        helloLine({ cameInToday: 0, somethingLive: false, pageIsLive: false }),
        "Let's get some people through the door.",
    );
});

// Today beats everything: a business whose offer ended this afternoon
// still had people through the door this morning.
test("what happened today is said even once nothing is live", () => {
    assert.equal(
        helloLine({ cameInToday: 3, somethingLive: false, pageIsLive: false }),
        "3 people came in because of you. Nice one.",
    );
});
