import assert from "node:assert/strict";
import { test } from "node:test";

import { offerSchema } from "@/lib/offer-schema";

// The small print is optional, which is what the field says: "Any
// small print? Shown under 'Offer terms' on the offer's own page.
// Leave it empty if there isn't one." It was required, so an offer
// written from scratch could not be
// saved at all -- including the one somebody writes on the last step
// of setup.
//
// offerRow() already turned an empty value into "Each customer can
// grab it once.", a line that could never run.

const anOffer = (over: Record<string, unknown> = {}) => ({
    discount: "Free bun with any coffee",
    description: "",
    kind: "other" as const,
    kindValue: "",
    kindQuantity: "",
    kindItem: "",
    kindCondition: "",
    availability: "always" as const,
    availableDays: [],
    availableFrom: "",
    availableUntil: "",
    audience: "everyone" as const,
    enforceSchedule: false,
    expiresAt: "",
    maxRedemptions: "",
    terms: "",
    ...over,
});

test("an offer saves with no small print", () => {
    const result = offerSchema().safeParse(anOffer());

    assert.equal(
        result.success,
        true,
        `empty small print should be allowed: ${JSON.stringify(result.error?.issues?.map((i) => `${i.path.join(".")}: ${i.message}`))}`,
    );
});

test("small print is still capped", () => {
    const tooLong = offerSchema().safeParse(anOffer({ terms: "x".repeat(5001) }));

    assert.equal(tooLong.success, false);
    assert.match(
        tooLong.error!.issues.map((i) => i.message).join(" "),
        /5000 characters/,
        "the cap should still be explained",
    );

    const fine = offerSchema().safeParse(anOffer({ terms: "Not with any other offer." }));

    assert.equal(fine.success, true);
});
