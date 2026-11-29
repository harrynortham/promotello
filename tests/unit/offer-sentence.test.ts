import assert from "node:assert/strict";
import { test } from "node:test";

import { offerInOneSentence } from "@/lib/offer-sentence";

const freebie = {
    headline: { kind: "freebie" as const, value: null, quantity: null, item: "flat white", text: null },
    availability: { days: [1, 2, 3, 4, 5], from: null, until: "11:00", audience: "everyone" as const },
    terms: "One each.",
    expiresAt: "2026-11-29",
};

test("it reads as one sentence the way a customer would hear it", () => {
    assert.equal(
        offerInOneSentence(freebie),
        "free flat white, weekdays, until 11am, one each, until Sunday 29 November.",
    );
});

// "Any time" is the absence of a rule, and a sentence that says it is
// longer without being clearer.
test("any time is left out", () => {
    const sentence = offerInOneSentence({
        ...freebie,
        availability: { days: null, from: null, until: null, audience: "everyone" },
    });

    assert.doesNotMatch(sentence, /any time/i);
    assert.match(sentence, /one each/);
});

test("no terms and no end date is still a sentence", () => {
    assert.equal(
        offerInOneSentence({
            headline: freebie.headline,
            availability: { days: null, from: null, until: null, audience: "everyone" },
        }),
        "free flat white."
    );
});

// Nothing written yet: the preview shows the empty state rather than
// a sentence about nothing.
test("an offer with no shape yet has no sentence", () => {
    assert.equal(
        offerInOneSentence({
            headline: { kind: "freebie", value: null, quantity: null, item: null, text: null },
            availability: { days: null, from: null, until: null, audience: "everyone" },
        }),
        "",
    );
});

test("new customers only is carried into it", () => {
    assert.match(
        offerInOneSentence({
            ...freebie,
            availability: { ...freebie.availability, audience: "new_customers" },
        }),
        /new customers only/i,
    );
});

// "Mon–Sat" is a name, not a word: lowering its first letter gave
// "mon–Sat", which reads as a typo. "Weekdays" is a word and still
// lowers.
test("a shortened day keeps its capital in the sentence", () => {
    const sentence = (days: number[]) =>
        offerInOneSentence({
            headline: { kind: "freebie", item: "a flat white" },
            availability: { days, from: null, until: null, audience: "everyone" },
        });

    assert.match(sentence([1, 2, 3, 4, 5, 6]), /Mon–Sat/);
    assert.match(sentence([1, 2, 3, 4, 5]), /weekdays/);
});
