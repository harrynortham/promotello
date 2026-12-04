import assert from "node:assert/strict";
import { test } from "node:test";

import {
    NOTHING_DONE,
    nextStep,
    setupFlowSteps,
    setupSteps,
    type SetupState,
} from "@/lib/setup-steps";

// The rules behind the checklist on Today
// (docs/restyle/mockups/91 to 93). The card is drawn in
// components/business-onboarding-checklist.tsx; what is worth holding
// still is which step is lit up, what ticks it, and the three
// remembered answers that decide whether the card is there at all.
//
// Those three are columns on the business (20270408090000), so the
// states are written here as the page reads them rather than as a
// component prop: hidden, copied, and seen.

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

// What Today does with the three remembered answers. The page holds
// this in four lines; it is written out once here so the combinations
// are checked rather than assumed.
function todayShows(input: {
    state: SetupState;
    hiddenAt?: string | null;
    doneSeenAt?: string | null;
}) {
    const steps = setupSteps(input.state);
    const left = steps.filter((step) => !step.done).length;

    if (left === 0) return input.doneSeenAt ? "nothing" : "you're set";

    return input.hiddenAt ? "finish setting up" : "the checklist";
}

test("eight steps, in the order the mockups put them", () => {
    const order = setupSteps(NOTHING_DONE).map((step) => step.id);

    assert.equal(order.length, 8);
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
});

test("the next unfinished step is the one that gets lit up", () => {
    assert.equal(nextStep(setupSteps(NOTHING_DONE))?.id, "handle");

    const partway = setupSteps({ ...NOTHING_DONE, choseHandle: true, choseColour: true });
    assert.equal(nextStep(partway)?.id, "logo");

    // Nothing to light up once they are all in.
    assert.equal(nextStep(setupSteps(everything)), null);
});

test("the address and the hours are one step, and half is not done", () => {
    const step = (state: SetupState) => setupSteps(state).find((one) => one.id === "place")!;

    assert.equal(step({ ...NOTHING_DONE, hasAddress: true }).done, false);
    assert.equal(step({ ...NOTHING_DONE, hasHours: true }).done, false);
    assert.equal(step({ ...NOTHING_DONE, hasAddress: true, hasHours: true }).done, true);
});

// Nothing can see inside an Instagram bio, so pressing "Copy my link"
// is what ticks it. The step cannot be worked out from anything else,
// which is the whole reason the column exists.
test("the bio link is ticked by copying it, and by nothing else", () => {
    const withEverythingElse: SetupState = { ...everything, copiedLink: false };
    const step = (state: SetupState) => setupSteps(state).find((one) => one.id === "bio_link")!;

    assert.equal(step(withEverythingElse).done, false, "a finished page does not tick it");
    assert.equal(step({ ...NOTHING_DONE, copiedLink: true }).done, true);

    // And it is the last thing standing between them and a finished
    // checklist, which is what makes the tick worth having.
    assert.equal(nextStep(setupSteps(withEverythingElse))?.id, "bio_link");
});

test("the poster step is done by having one, not by saying so", () => {
    const step = (state: SetupState) => setupSteps(state).find((one) => one.id === "poster")!;

    assert.equal(step(NOTHING_DONE).done, false);
    assert.equal(step({ ...NOTHING_DONE, hasPoster: true }).done, true);
});

test("hide for now puts the card away, and it can be brought back", () => {
    const partway: SetupState = { ...NOTHING_DONE, choseHandle: true };

    assert.equal(todayShows({ state: partway }), "the checklist");
    assert.equal(
        todayShows({ state: partway, hiddenAt: "2026-11-29T09:00:00Z" }),
        "finish setting up",
    );

    // Bringing it back is clearing the same answer.
    assert.equal(todayShows({ state: partway, hiddenAt: null }), "the checklist");
});

test("the finished card is shown once and then never again", () => {
    assert.equal(todayShows({ state: everything }), "you're set");
    assert.equal(
        todayShows({ state: everything, doneSeenAt: "2026-11-29T09:00:00Z" }),
        "nothing",
    );
});

// Hiding an unfinished checklist says nothing about the card that
// comes later: somebody who put the list away still gets told when
// they are done.
test("hiding the checklist does not hide the finished card", () => {
    assert.equal(
        todayShows({ state: everything, hiddenAt: "2026-11-29T09:00:00Z" }),
        "you're set",
    );
});

// The walkthrough builds the page. Putting a link in a bio and
// printing a poster are done away from the screen, so they are on
// Today and not in the flow -- one list either way.
test("the setup flow walks the steps that build the page", () => {
    const flow = setupFlowSteps(NOTHING_DONE).map((step) => step.id);

    // The mockups' order (172 to 177, and 192 for the hours): where you
    // are is step 3, the hours step 4, and the words and the logo share
    // step 5, so the logo is not a step of its own here. The hours are
    // the other way round -- a screen of their own in the flow, and one
    // line on Today under the address.
    assert.deepEqual(flow, ["handle", "colour", "place", "hours", "description", "offer"]);
    assert.equal(flow.includes("logo"), false);
    // Today's ids exclude the hours at the type level, so this reads
    // them as strings: the point is that the list really is the eight,
    // not that the compiler agrees.
    assert.equal(
        setupSteps(NOTHING_DONE).map((step) => String(step.id)).includes("hours"),
        false,
    );
    assert.equal(flow.includes("bio_link"), false);
    assert.equal(flow.includes("poster"), false);

    // Still eight on Today.
    assert.equal(setupSteps(NOTHING_DONE).length, 8);
});
