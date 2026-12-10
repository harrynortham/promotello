import { test } from "node:test";
import assert from "node:assert/strict";

import { placeNews, until, NEWS_WINDOW_DAYS } from "@/lib/place-news";

// The one line under a place the customer follows (227).

const TODAY = new Date("2026-12-10T12:00:00Z");

const offer = (headline: string, expiresAt: string | null) => ({
    headline,
    endsAt: expiresAt,
    startedAt: "2026-12-01",
    expiresAt,
});

test("a live offer is what it is and when it ends", () => {
    assert.equal(
        placeNews({ live: offer("£5 off a beard trim", "2026-12-12"), ended: null }, TODAY),
        "£5 off a beard trim, until Saturday.",
    );
});

test("a weekday a week out would be the wrong Saturday, so it says the date", () => {
    assert.equal(until("2026-12-12", TODAY), "until Saturday");
    assert.equal(until("2026-12-19", TODAY), "until 19 December");
});

test("an offer that never ends says so by saying nothing about it", () => {
    assert.equal(
        placeNews({ live: offer("Free wrap with any bouquet", null), ended: null }, TODAY),
        "Free wrap with any bouquet.",
    );
});

test("something to take beats something that has gone", () => {
    assert.equal(
        placeNews(
            { live: offer("Free bun", "2026-12-12"), ended: offer("Free wrap", "2026-12-01") },
            TODAY,
        ),
        "Free bun, until Saturday.",
    );
});

test("an offer that ended recently is the news", () => {
    assert.equal(
        placeNews({ live: null, ended: offer("Free wrap with any bouquet", "2026-12-01") }, TODAY),
        "Free wrap with any bouquet has ended.",
    );
});

test("one that ended long ago is not news any more", () => {
    const old = new Date(TODAY.getTime() - (NEWS_WINDOW_DAYS + 5) * 86_400_000)
        .toISOString()
        .slice(0, 10);

    assert.equal(
        placeNews({ live: null, ended: offer("Free wrap", old) }, TODAY),
        "Nothing new just now.",
    );
});

// 227 writes "Nothing new this week." Nothing records what a customer
// has seen, so the window is what the line can honestly claim.
test("a place that has never had an offer gets no line at all", () => {
    assert.equal(placeNews({ live: null, ended: null }, TODAY), null);
});
