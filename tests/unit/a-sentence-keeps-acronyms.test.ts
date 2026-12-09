import assert from "node:assert/strict";
import { test } from "node:test";

import { offerInOneSentence } from "@/lib/offer-sentence";

// L5. The "In a sentence" preview lower-cased the first letter of the
// headline whatever followed it, so "QA free cookie with any latte"
// read "qA free cookie with any latte" -- in the preview a business
// reads to check its own offer before publishing.

const sentence = (text: string) =>
    offerInOneSentence({
        headline: { kind: "other", value: null, quantity: null, item: null, condition: null, text },
        availability: { days: [], from: null, until: null, audience: "everyone" },
        expiresAt: null,
    });

test("an acronym keeps its capitals", () => {
    assert.match(sentence("QA free cookie"), /QA free cookie/);
    assert.doesNotMatch(sentence("QA free cookie"), /qA/);
});

test("a single capital on its own is left alone", () => {
    assert.match(sentence("A free cookie"), /A free cookie/);
});

test("an ordinary headline still lowers, because it reads better", () => {
    assert.match(sentence("Free flat white"), /free flat white/);
});

test("a shortened day is still a name", () => {
    // The rule that was already there.
    assert.match(sentence("Mon-Sat deals"), /Mon-Sat deals/);
});
