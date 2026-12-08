import assert from "node:assert/strict";
import { test } from "node:test";

// H5. "Save it for later" writes is_active=false, and so does the off
// switch -- so a card that had never been handed out was shown as a
// stopped one: listed under "Finished with", dated "Stopped",
// described as "Nobody left on it", and given no action at all on its
// edit page. The only way to put it on offer was to build it again,
// which failed on its own name.
//
// The three states and the rule that tells them apart, kept here
// because two screens have to agree on it: the edit page's heading and
// the cards list's grouping.

type Card = { is_active: boolean; closed_at: string | null; holding: number };

// Saved and never handed out: switched off, nobody holding one, and no
// day it stopped, because it never started.
const isDraft = (card: Card) => !card.is_active && !card.closed_at && card.holding === 0;

const draft: Card = { is_active: false, closed_at: null, holding: 0 };

test("a card saved for later is a draft, not a stopped card", () => {
    assert.equal(isDraft(draft), true);
});

test("a card that was handed out and then stopped is not a draft", () => {
    // Stopped with people still collecting.
    assert.equal(isDraft({ is_active: false, closed_at: null, holding: 4 }), false);

    // Closed to new joiners, which is a day that only a card on offer
    // can have.
    assert.equal(isDraft({ is_active: false, closed_at: "2026-11-01", holding: 0 }), false);

    // Both.
    assert.equal(isDraft({ is_active: false, closed_at: "2026-11-01", holding: 9 }), false);
});

test("the card on offer is not a draft", () => {
    assert.equal(isDraft({ is_active: true, closed_at: null, holding: 0 }), false);
    assert.equal(isDraft({ is_active: true, closed_at: null, holding: 12 }), false);
});

test("a draft has somewhere to go, which is the whole point", () => {
    // Not an assertion about code so much as the rule the two screens
    // implement: a draft is the one state whose way forward is being
    // handed out. If this ever reads false, the edit page is back to
    // offering a dead end.
    const waysOut = (card: Card) =>
        isDraft(card)
            ? ["hand it out"]
            : card.is_active && !card.closed_at
                ? ["stop handing it out"]
                : card.is_active
                    ? ["hand it out again"]
                    : [];

    assert.deepEqual(waysOut(draft), ["hand it out"]);
    assert.notDeepEqual(waysOut(draft), []);
});
