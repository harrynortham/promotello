import assert from "node:assert/strict";
import { test } from "node:test";

import { isBusinessDestination, safeNextPath } from "@/lib/redirects";

test("the business side is every page under /business", () => {
    assert.equal(isBusinessDestination("/onboarding"), true);
    assert.equal(isBusinessDestination("/business/dashboard"), true);
    // The one that was missed: claiming a preview is a business signing up.
    assert.equal(isBusinessDestination("/business/preview/amsterdam-dandy-fcdbe48a"), true);
    assert.equal(isBusinessDestination("/business"), true);
});

test("the public directory is a customer reading about a business", () => {
    assert.equal(isBusinessDestination("/businesses/amsterdam-dandy-bristol-34qpuc"), false);
    assert.equal(isBusinessDestination("/dashboard"), false);
    assert.equal(isBusinessDestination("/offers/something"), false);
    assert.equal(isBusinessDestination("/account"), false);
});

test("a preview link is still an allowed destination", () => {
    const next = "/business/preview/amsterdam-dandy-fcdbe48a-49fc-450a-9eaa-07fed0b1717f";

    assert.equal(safeNextPath(next), next);
    assert.equal(safeNextPath("https://example.com"), null);
});

// /@handle is the shop's page now, so somebody signing in to follow
// one has to be able to come back to it.
test("a shop's handle is a place you can be sent back to", () => {
    assert.equal(safeNextPath("/@jinzu"), "/@jinzu");
    assert.equal(safeNextPath("/@harbour-grind?join=1"), "/@harbour-grind?join=1");
});

test("and nothing else that merely starts with an at sign", () => {
    assert.equal(safeNextPath("/@"), null);
    assert.equal(safeNextPath("/@a"), null, "too short to be a handle");
    assert.equal(safeNextPath("/@UPPER"), null);
    assert.equal(safeNextPath("/@evil/path"), null);
    assert.equal(safeNextPath("/@with.dot"), null);
});
