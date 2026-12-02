import assert from "node:assert/strict";
import { test } from "node:test";

import { stampCardLine } from "@/lib/stamp-card-state";

// The exact sentence mockup 142 draws. Written out in full, because
// the way this was lost was a rebuild that matched every measurement
// on the mockup and dropped one of its sentences.
test("the line is the mockup's, word for word", () => {
    assert.equal(
        stampCardLine(6, 10),
        "6 of 10. 4 more and the next one's on the house.",
    );
});

test("a card with one to go still reads as a sentence", () => {
    assert.equal(
        stampCardLine(9, 10),
        "9 of 10. 1 more and the next one's on the house.",
    );
});

test("a full card stops counting and says what to do", () => {
    assert.equal(stampCardLine(10, 10), "10 of 10. Ready to claim.");
    // Over-stamped, which a race between two staff phones can do.
    assert.equal(stampCardLine(11, 10), "10 of 10. Ready to claim.");
});

test("a card nobody has stamped yet says how far it is", () => {
    assert.equal(
        stampCardLine(0, 8),
        "0 of 8. 8 more and the next one's on the house.",
    );
});
