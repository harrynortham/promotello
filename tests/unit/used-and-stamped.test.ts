import assert from "node:assert/strict";
import { test } from "node:test";

import { whereRedemptionsWent } from "@/lib/used-and-stamped";

// The old address outlives the rename: it is in sent email, in
// notifications already written, and in the hands of anybody who
// bookmarked it. Where each kind of link lands is a decision, so it
// is written down here.

const went = (query: Record<string, string | undefined>) => whereRedemptionsWent("b-1", query);

test("a plain link goes to the record", () => {
    assert.equal(went({}), "/business/b-1/used-and-stamped");
});

test("the offer and the page are carried across", () => {
    assert.equal(went({ offer: "o-9", page: "3" }), "/business/b-1/used-and-stamped?offer=o-9&page=3");
    assert.equal(went({ offer: "o-9" }), "/business/b-1/used-and-stamped?offer=o-9");
});

// Somebody with a code in their hand has a customer in front of
// them. Landing them on a log would be landing them nowhere.
test("a code goes to Today, with the scanner open", () => {
    assert.equal(went({ code: "7F3A9C2E10" }), "/business/b-1?code=7F3A9C2E10&scan=1");
    assert.equal(went({ used: "1" }), "/business/b-1?used=1&scan=1");
});

test("what is still to be used is the Offers page", () => {
    // This page only shows what has happened. What has not happened
    // is the count beside each offer.
    assert.equal(went({ show: "to-use" }), "/business/b-1/offers");
});

test("a code wins over anything else on the link", () => {
    assert.equal(went({ code: "ABC", show: "to-use", offer: "o-1" }), "/business/b-1?code=ABC&scan=1");
});
