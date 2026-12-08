import assert from "node:assert/strict";
import { test } from "node:test";

import { daySchema } from "@/lib/business-hours";
import { offerAvailabilitySchema } from "@/lib/offer-schema";
import { availabilityLine } from "@/lib/schedule";

// H8. Both forms demanded a closing time later in the day than the
// opening one. A pub open 18:00 to 01:00 could not save its hours
// ("The closing time must be after the opening time"), and an offer
// from 18:00 until 09:00 passed the form and then failed on insert
// with the raw constraint name shown to the business.
//
// openingLabel() and offer_available_now() have always read a closing
// time earlier than the opening one as the next morning. Only the
// rules in front of them said no.

const aDay = (over: Record<string, unknown> = {}) => ({
    status: "open",
    opensAt: "18:00",
    closesAt: "01:00",
    ...over,
});

test("a bar can open at six and shut at one", () => {
    assert.equal(daySchema.safeParse(aDay()).success, true);
});

test("a shop can still keep ordinary hours", () => {
    assert.equal(daySchema.safeParse(aDay({ opensAt: "09:00", closesAt: "17:00" })).success, true);
});

test("the same time twice is still a typo", () => {
    const checked = daySchema.safeParse(aDay({ opensAt: "18:00", closesAt: "18:00" }));

    assert.equal(checked.success, false);
    assert.match(checked.error!.issues[0].message, /same/);
    // Under the field it is about.
    assert.deepEqual(checked.error!.issues[0].path, ["closesAt"]);
});

const anOffer = (over: Record<string, unknown> = {}) => ({
    when: "times",
    availableDays: [5, 6],
    availableFrom: "18:00",
    availableUntil: "01:00",
    audience: "everyone",
    enforceSchedule: false,
    ...over,
});

test("an offer can run from six until one", () => {
    assert.equal(offerAvailabilitySchema().safeParse(anOffer()).success, true);
});

test("an offer can run from six until nine the next morning", () => {
    assert.equal(
        offerAvailabilitySchema().safeParse(anOffer({ availableUntil: "09:00" })).success,
        true,
    );
});

test("an offer's start and end cannot be the same time", () => {
    const checked = offerAvailabilitySchema().safeParse(anOffer({ availableUntil: "18:00" }));

    assert.equal(checked.success, false);
    assert.deepEqual(checked.error!.issues[0].path, ["availableUntil"]);
    assert.match(checked.error!.issues[0].message, /same/);
});

test("one open end is still a real answer", () => {
    assert.equal(offerAvailabilitySchema().safeParse(anOffer({ availableUntil: "" })).success, true);
    assert.equal(offerAvailabilitySchema().safeParse(anOffer({ availableFrom: "" })).success, true);
});

// What a customer reads. An overnight window is only sensible one way
// round, so the existing wording already carries it.
test("an overnight window reads the right way round", () => {
    assert.equal(
        availabilityLine({ days: [], from: "18:00", until: "01:00", audience: "everyone" }),
        "Every day, 6pm–1am",
    );
    assert.equal(
        availabilityLine({ days: [5], from: "22:00", until: "02:30", audience: "everyone" }),
        "Fridays, 10pm–2:30am",
    );
});
