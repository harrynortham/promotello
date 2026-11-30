import assert from "node:assert/strict";
import { test } from "node:test";

import {
    NOTHING_DONE,
    firstUnfinished,
    isSetupStepId,
    missingBeforeReview,
    readyForReview,
    setupFinished,
    setupProgress,
    setupSteps,
    type SetupState,
} from "@/lib/setup-steps";

const nothing: SetupState = NOTHING_DONE;

const everything: SetupState = {
    choseHandle: true,
    choseColour: true,
    hasLogo: true,
    hasDescription: true,
    hasAddress: true,
    hasHours: true,
    copiedLink: true,
    hasOffer: true,
    hasPoster: true,
    sentForReview: true,
};

test("the page comes before the offer that points at it", () => {
    const order = setupSteps(nothing).map((step) => step.id);

    // No "review" step: a page goes to us when it has the three things
    // that make a listing, not when somebody presses something
    // (20270123090000_the_queue_fills_itself.sql).
    // The handle is first: it is the one thing here that is hard to
    // change later, because an address that has been in a bio and on a
    // poster cannot quietly become another one.
    assert.deepEqual(order, [
        "handle",
        "colour",
        "logo",
        "description",
        "place",
        "bio_link",
        "offer",
        "poster",
    ]);
    assert.equal(
        (order as string[]).includes("review"),
        false,
        "nothing is sent by hand any more",
    );
});

test("a page we built arrives part-finished, and starts at what is left", () => {
    // What creating a preview fills in: a description, an address, and
    // whatever picture we found.
    const claimed_state = { ...nothing, hasDescription: true, hasAddress: true, hasLogo: true };
    const claimed = setupSteps(claimed_state);

    // It starts at the handle, which is right for this path above any
    // other: we named the page before they saw it, so the first thing
    // we owe them is the chance to say what it is called.
    assert.equal(firstUnfinished(claimed), "handle");
    // The description and the logo. The address is half of the place
    // step, and half is not done.
    assert.equal(setupProgress(claimed).done, 2);
    assert.equal(
        setupSteps({ ...claimed_state, hasHours: true }).find((step) => step.id === "place")?.done,
        true,
        "the step is done once both halves are",
    );
});

test("nothing left means nothing to show", () => {
    const done = setupSteps(everything);

    assert.equal(setupFinished(done), true);
    assert.equal(firstUnfinished(done), null);
    assert.equal(setupProgress(done).percent, 100);
});

test("what is still missing is named, rather than silently holding the page", () => {
    const missing = missingBeforeReview(setupSteps({ ...everything, hasHours: false, hasAddress: false }));

    assert.deepEqual(missing.map((step) => step.id), ["place"]);
    // The offer comes after sending, so it is never in the way of it.
    assert.equal(missingBeforeReview(setupSteps({ ...everything, hasOffer: false })).length, 0);
});

// The logo offers "I'll add it later" and the page has a real answer
// without one -- a monogram of the initials. A skip the queue then
// refuses to honour is worse than no skip: a business with no logo to
// hand, which is most small ones, could not go live at all.
test("the logo can be left for later, and the shop still reaches the queue", () => {
    const withoutEither = {
        ...everything,
        hasLogo: false,
        choseHandle: false,
        choseColour: false,
    };

    assert.deepEqual(missingBeforeReview(setupSteps(withoutEither)), []);
    assert.equal(readyForReview(withoutEither), true);

    // The three that make it a listing still do block.
    assert.equal(readyForReview({ ...everything, hasDescription: false }), false);
    assert.equal(readyForReview({ ...everything, hasAddress: false }), false);
    assert.equal(readyForReview({ ...everything, hasHours: false }), false);

    // And they are still steps: left for later, not taken off the list.
    const list = setupSteps(withoutEither);
    assert.equal(list.some((step) => step.id === "logo" && !step.done), true);
});

test("only the steps that exist can be asked for", () => {
    assert.equal(isSetupStepId("poster"), true);
    assert.equal(isSetupStepId("billing"), false);
    assert.equal(isSetupStepId(null), false);
});
