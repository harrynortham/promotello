import assert from "node:assert/strict";
import { test } from "node:test";

import { offerRow, weWroteIt } from "@/lib/offer-schema";

// H7. The description box is optional, so offerRow writes the offer as
// a sentence when it is empty. Edit loaded that sentence back into the
// box, which made it count as theirs -- and froze it. The headline
// became "Free cookie or brownie with any latte" while the poster, the
// public page and the staff redeem screen all still said "free cookie
// with any latte".

const anOffer = (over: Record<string, unknown> = {}) => ({
    title: "",
    category: "",
    kind: "freebie",
    kindValue: "",
    kindQuantity: "",
    kindItem: "cookie",
    kindCondition: "any latte",
    discount: "",
    description: "",
    availableDays: [] as number[],
    availableFrom: "",
    availableUntil: "",
    audience: "everyone" as const,
    enforceSchedule: false,
    expiresAt: "",
    maxRedemptions: "",
    terms: "",
    ...over,
});

test("an offer with no description written gets one, and says so", () => {
    const row = offerRow(anOffer() as never);

    assert.equal(row.description_generated, true);
    assert.match(row.description, /cookie/);
    assert.match(row.description, /any latte/);
});

test("a description the business typed is kept, and marked as theirs", () => {
    const row = offerRow(anOffer({ description: "Made on the morning, gone by lunch." }) as never);

    assert.equal(row.description_generated, false);
    assert.equal(row.description, "Made on the morning, gone by lunch.");
});

// The round trip: what offerRow wrote, read back as a row, is
// recognised as ours -- so Edit clears the box and writes it again
// from whatever the parts now say.
test("a description we wrote is recognised when the offer is read back", () => {
    const row = offerRow(anOffer() as never);

    assert.equal(
        weWroteIt({
            description: row.description,
            description_generated: row.description_generated,
            kind: row.kind,
            kind_value: row.kind_value,
            kind_quantity: row.kind_quantity,
            kind_item: row.kind_item,
            kind_condition: row.kind_condition,
            available_days: row.available_days,
            available_from: row.available_from,
            available_until: row.available_until,
            audience: row.audience,
            expires_at: row.expires_at,
        }),
        true,
    );
});

test("a description they wrote is left alone", () => {
    const row = offerRow(anOffer({ description: "Our own words." }) as never);

    assert.equal(
        weWroteIt({
            description: row.description,
            description_generated: row.description_generated,
            kind: row.kind,
            kind_value: row.kind_value,
            kind_quantity: row.kind_quantity,
            kind_item: row.kind_item,
            kind_condition: row.kind_condition,
            available_days: row.available_days,
            available_from: row.available_from,
            available_until: row.available_until,
            audience: row.audience,
            expires_at: row.expires_at,
        }),
        false,
    );
});

// Rows written before the column existed have it false, so the only
// other check there is has to carry them: a description that is
// exactly the sentence the offer's own columns produce was not typed.
test("an offer older than the column is still recognised", () => {
    const row = offerRow(anOffer() as never);

    assert.equal(
        weWroteIt({
            description: row.description,
            // As the backfill leaves it.
            description_generated: false,
            kind: row.kind,
            kind_value: row.kind_value,
            kind_quantity: row.kind_quantity,
            kind_item: row.kind_item,
            kind_condition: row.kind_condition,
            available_days: row.available_days,
            available_from: row.available_from,
            available_until: row.available_until,
            audience: row.audience,
            expires_at: row.expires_at,
        }),
        true,
    );
});

// The whole point: the condition is part of the offer, so it is part of
// the sentence. It was dropped on the way into Edit, which is how a
// free cookie with any latte became a free cookie.
test("the condition reaches the row and the sentence", () => {
    const row = offerRow(anOffer() as never);

    assert.equal(row.kind_condition, "any latte");
    assert.match(row.discount, /any latte/);
});
