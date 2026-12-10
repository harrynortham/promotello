import assert from "node:assert/strict";
import { test } from "node:test";

import { cardsOnTheGoLine, homeGreeting, homeSummary, timeOfDay } from "@/lib/customer-home";

// Mockups 75 and 81 draw one of these. The rest are the states the
// brief asks for and the mockups do not show.

const at = (iso: string) => new Date(iso);

test("the greeting follows the clock, in London", () => {
    assert.equal(timeOfDay(at("2026-12-02T08:00:00Z")), "Morning");
    assert.equal(timeOfDay(at("2026-12-02T13:00:00Z")), "Afternoon");
    assert.equal(timeOfDay(at("2026-12-02T19:00:00Z")), "Evening");
});

test("the mockup's line, word for word", () => {
    assert.equal(homeGreeting(at("2026-12-02T08:00:00Z"), "Priya"), "Morning, Priya.");
    assert.equal(homeSummary(1, 2), "One reward and two offers ready to use.");
});

// Somebody who signed in with a code and never gave a name.
test("no name, so the greeting is just the time of day", () => {
    assert.equal(homeGreeting(at("2026-12-02T08:00:00Z"), null), "Morning.");
    assert.equal(homeGreeting(at("2026-12-02T19:00:00Z"), ""), "Evening.");
});

test("one of a thing is singular, and the sentence only counts what there is", () => {
    assert.equal(homeSummary(1, 0), "One reward ready to use.");
    assert.equal(homeSummary(0, 1), "One offer ready to use.");
    assert.equal(homeSummary(0, 3), "Three offers ready to use.");
    assert.equal(homeSummary(2, 2), "Two rewards and two offers ready to use.");
    assert.equal(homeSummary(0, 0), "Nothing waiting just now.");
});

// A new customer, and anybody on a quiet week.
test("nothing waiting says so rather than counting nothing", () => {
    assert.equal(homeSummary(0, 0), "Nothing waiting just now.");
});

test("past nine it stops spelling them out", () => {
    assert.equal(homeSummary(0, 12), "12 offers ready to use.");
});

// Mockup 76 draws one of these; 159 and 160 draw the other two.
test("the line under Stamp cards counts what is on the go", () => {
    assert.equal(cardsOnTheGoLine(3, 0), "Three cards on the go. None in your coat pocket.");
    assert.equal(cardsOnTheGoLine(1, 2), "One card on the go. None in your coat pocket.");
});

test("nothing on the go says which kind of nothing it is", () => {
    // 160: they have finished some, so there is somewhere to look.
    assert.equal(cardsOnTheGoLine(0, 4), "Nothing on the go right now.");
    // 159: they have never had one.
    assert.equal(cardsOnTheGoLine(0, 0), "Every card you collect, kept on your phone.");
});
