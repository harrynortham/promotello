import assert from "node:assert/strict";
import { test } from "node:test";

import {
    adminQueue,
    businessApproved,
    businessRejected,
    newStampCardCard,
    newOfferFromFollowed,
    followedBusinessClosed,
    offerApproved,
    offerEditApproved,
    offerExpiring,
    offerEditRejected,
    offerFullyClaimed,
    offerLowStock,
    offerRejected,
    offersPaused,
    paymentFailed,
    posterPointingNowhere,
    rewardGiven,
    rewardReady,
    voucherExpiring,
    voucherIssued,
    voucherUsed,
    type NotificationContent,
    businessRestored,
    businessSuspended,
    offerRestored,
    offerSuspended,
} from "@/lib/notifications";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { daysUntil } from "@/lib/daily-notices";

const business = { id: "b-1", name: "Dublin Pub" };
const offer = { id: "o-1", title: "Free pastry", slug: "dublin-pub-free-pastry", businessId: "b-1" };

// Every builder, so one that is added without a test is obvious.
const everything: [string, NotificationContent][] = [
    ["businessApproved", businessApproved(business)],
    ["businessRejected", businessRejected(business)],
    ["offerApproved", offerApproved(offer)],
    ["offerRejected", offerRejected(offer)],
    ["offerEditApproved", offerEditApproved({ id: "e-1", offerTitle: "Free pastry", businessId: "b-1" })],
    ["offerEditRejected", offerEditRejected({ id: "e-1", offerTitle: "Free pastry", businessId: "b-1" })],
    ["offerFullyClaimed", offerFullyClaimed({ ...offer, maxRedemptions: 100 })],
    ["offerLowStock", offerLowStock({ ...offer, remaining: 3 })],
    [
        "newOfferFromFollowed",
        newOfferFromFollowed({
            id: "o-1",
            title: "Free pastry with any hot drink",
            slug: "dublin-pub-free-pastry",
            discount: "Free pastry",
            businessName: "Dublin Pub",
        }),
    ],
    ["voucherIssued", voucherIssued({ id: "v-1", reward: "a free coffee", businessName: "Dublin Pub" })],
    [
        "newStampCardCard",
        newStampCardCard({
            id: "c-1",
            programId: "p-2",
            stampsRequired: 8,
            reward: "A free coffee",
            businessName: "Dublin Pub",
        }),
    ],
];

test("a business hears what happened to its page", () => {
    assert.deepEqual(businessApproved(business), {
        type: "business_approved",
        title: "Dublin Pub is live on Promotello",
        body: "Customers can find your page now. Add an offer to give them a reason to come in.",
        href: "/business/b-1",
        businessId: "b-1",
        dedupeKey: "business:b-1:approved",
    });

    // A business approved alongside its first offer was told to add one.
    assert.equal(
        businessApproved(business, true).body,
        "Customers can find your page now. Put a QR poster in your window so passers-by can scan it.",
        "with an offer already written, the nudge is the poster",
    );
    assert.equal(
        businessApproved(business, true).dedupeKey,
        businessApproved(business).dedupeKey,
        "either way it is the same notification, so it is sent once",
    );

    const no = businessRejected(business, { reason: "address", note: null });
    assert.equal(no.title, "We couldn't approve Dublin Pub yet");
    // It used to send them to the contact form: asking us was the only
    // thing they could do. The overview now has the reason, what to
    // change, and a way to reach us.
    assert.equal(no.href, "/business/b-1", "to the page that says why");
    assert.equal(no.dedupeKey, "business:b-1:rejected");

    // The body used to say "we've emailed you what needs changing",
    // which the email did not do: it listed what the reason might have
    // been. It carries the reason itself now.
    assert.match(no.body!, /couldn't place your address/);
    assert.ok(!no.body!.includes("We've emailed you"), "no promise to keep elsewhere");

    // What they wrote about this one in particular wins over the stock
    // sentence, because it was written about them.
    const written = businessRejected(business, {
        reason: "address",
        note: "The street number doesn't exist on that road.",
    });
    assert.equal(written.body, "The street number doesn't exist on that road.");

    // Declined before declines carried a reason: the old words, rather
    // than a cause we never recorded.
    assert.match(businessRejected(business).body!, /Reply to the email/);
});

test("an offer's answer leads to the offers page either way", () => {
    for (const content of [offerApproved(offer), offerRejected(offer)]) {
        assert.equal(content.href, "/business/b-1/offers");
        assert.equal(content.businessId, "b-1");
    }

    assert.equal(offerApproved(offer).title, "“Free pastry” is live");
    assert.equal(offerApproved(offer).dedupeKey, "offer:o-1:approved");
    assert.equal(offerRejected(offer).dedupeKey, "offer:o-1:rejected");
});

test("an edit is keyed on the edit, so an answer can only land once", () => {
    const edit = { id: "e-1", offerTitle: "Free pastry", businessId: "b-1" };

    // Both decisions share the key: an edit is answered once, and the
    // row that exists is the answer it got.
    assert.equal(offerEditApproved(edit).dedupeKey, "offer-edit:e-1");
    assert.equal(offerEditRejected(edit).dedupeKey, "offer-edit:e-1");
    assert.match(offerEditApproved(edit).title, /are live$/);
    assert.match(offerEditRejected(edit).title, /^We couldn't approve/);
});

test("stock says the number, and counts a single claim properly", () => {
    assert.equal(
        offerFullyClaimed({ ...offer, maxRedemptions: 100 }).title,
        "All 100 of “Free pastry” have been claimed",
    );

    assert.equal(offerLowStock({ ...offer, remaining: 3 }).title, "Only 3 claims left on “Free pastry”");
    assert.equal(offerLowStock({ ...offer, remaining: 1 }).title, "Only 1 claim left on “Free pastry”");

    // The two kinds are told apart, so a low-stock warning doesn't block
    // the sold-out one on the same offer.
    assert.notEqual(
        offerFullyClaimed({ ...offer, maxRedemptions: 100 }).dedupeKey,
        offerLowStock({ ...offer, remaining: 3 }).dedupeKey,
    );
});

test("a follower's notification reads like the card, and belongs to nobody's business", () => {
    const content = newOfferFromFollowed({
        id: "o-1",
        title: "Free pastry with any hot drink",
        slug: "dublin-pub-free-pastry",
        discount: "Free pastry",
        businessName: "Dublin Pub",
    });

    assert.equal(content.title, "Dublin Pub: Free pastry");
    assert.equal(content.body, "Free pastry with any hot drink");
    assert.equal(content.href, "/offers/dublin-pub-free-pastry");
    // A customer following a business is not one of its people, so the
    // row carries no business context for them.
    assert.equal(content.businessId, undefined);
});

test("a voucher says who sent it and where it is", () => {
    const content = voucherIssued({ id: "v-1", reward: "a free coffee", businessName: "Dublin Pub" });

    assert.equal(content.title, "Dublin Pub sent you a free coffee");
    assert.equal(content.href, "/dashboard/offers");
    assert.equal(content.dedupeKey, "voucher:v-1");
});

test("every notification is one line, somewhere in this app, told once", () => {
    for (const [name, content] of everything) {
        assert.ok(content.title.length > 0, name);
        assert.ok(!content.title.includes("\n"), `${name}: one line`);
        assert.ok(!/!/.test(content.title), `${name}: no exclamation marks`);

        // The same rule the table enforces: a path in this app, never a
        // protocol-relative URL that would leave it.
        if (content.href) {
            assert.match(content.href, /^\/[^/]/, `${name}: ${content.href}`);
        }

        assert.ok(content.dedupeKey, `${name}: every event is told once`);
    }

    // No two builders share a key for different events.
    const keys = everything.map(([, content]) => content.dedupeKey);
    assert.equal(new Set(keys).size, keys.length - 1, "only the two edit answers share one");
});

// Handed the new card as the old one filled: the card is already theirs,
// so this says where it is rather than asking them to do anything.
test("the new stamp card names the deal and leads to the card", () => {
    const told = newStampCardCard({
        id: "c-1",
        programId: "p-2",
        stampsRequired: 8,
        reward: "A free coffee",
        businessName: "Dublin Pub",
    });

    assert.equal(told.title, "Dublin Pub has a new card: 8 stamps for a free coffee");
    assert.equal(told.href, "/stamp-card/p-2");
    // Keyed on the card they were given, so a second stamping attempt
    // on the old card cannot tell them twice.
    assert.equal(told.dedupeKey, "stamp-card:c-1");
});

// ---------------------------------------------------------------------------
// The ones added when the dot went live
// ---------------------------------------------------------------------------

// Every notification is somebody's interruption, so the words carry the
// thing itself — the number, the name, the date — rather than "something
// has happened, go and look".

test("a downgrade says how many offers went dark, and that they come back", () => {
    const many = offersPaused({ businessId: "b1", paused: 4 });

    // Where an offer "comes off" depends on whether there is a
    // directory to come off (lib/features.ts).
    assert.equal(
        many.title,
        DIRECTORY_ENABLED
            ? "4 offers have come off the directory"
            : "4 offers have come off your page",
    );
    assert.match(many.body!, /go back up the moment/);
    assert.equal(many.href, "/business/b1/billing");

    assert.equal(
        offersPaused({ businessId: "b1", paused: 1 }).title,
        DIRECTORY_ENABLED ? "An offer has come off the directory" : "An offer has come off your page",
    );
});

// One line per downgrade, not one per offer — and a later downgrade
// that pauses a different number is a different thing to say.
test("the paused-offers line is told once per downgrade", () => {
    assert.equal(
        offersPaused({ businessId: "b1", paused: 4 }).dedupeKey,
        offersPaused({ businessId: "b1", paused: 4 }).dedupeKey,
    );
    assert.notEqual(
        offersPaused({ businessId: "b1", paused: 4 }).dedupeKey,
        offersPaused({ businessId: "b1", paused: 2 }).dedupeKey,
    );
});

test("an expiring offer is counted in days, and tomorrow is said as tomorrow", () => {
    assert.equal(
        offerExpiring({ id: "o1", title: "Free pastry", businessId: "b1", days: 3 }).title,
        "“Free pastry” ends in 3 days",
    );
    assert.equal(
        offerExpiring({ id: "o1", title: "Free pastry", businessId: "b1", days: 1 }).title,
        "“Free pastry” ends tomorrow",
    );
    // Today, or a clock that disagrees with itself: still not "in 0 days".
    assert.equal(
        offerExpiring({ id: "o1", title: "Free pastry", businessId: "b1", days: 0 }).title,
        "“Free pastry” ends tomorrow",
    );
});

test("days until an offer ends is counted in whole days, from the UK's today", () => {
    assert.equal(daysUntil("2026-11-16", "2026-11-13"), 3);
    assert.equal(daysUntil("2026-11-14", "2026-11-13"), 1);
    assert.equal(daysUntil("2026-11-13", "2026-11-13"), 0);
    // Across a clock change, which is why this is not hours divided.
    assert.equal(daysUntil("2026-10-26", "2026-10-24"), 2);
});

test("a failed payment says what to do and where, while there is still time", () => {
    const notice = paymentFailed({ id: "b1", name: "Quayside Coffee" });

    assert.match(notice.title, /Quayside Coffee/);
    assert.match(notice.body!, /nothing stops while there's still time/);
    assert.equal(notice.href, "/business/b1/billing");
});

test("a poster pointing nowhere repeats the reason it is dead", () => {
    const notice = posterPointingNowhere({
        id: "q1",
        label: "Front window",
        businessId: "b1",
        problem: "The offer ended on 3 March.",
    });

    assert.match(notice.title, /“Front window”/);
    assert.match(notice.body!, /The offer ended on 3 March\./);
    assert.equal(notice.href, "/business/b1/posters");
});

// A card fills again and again, and each round earns its own reward.
test("a ready reward is told once a round, not once a card", () => {
    const card = { id: "c1", programId: "p1", businessName: "Quayside Coffee", reward: "A free coffee" };

    assert.equal(rewardReady({ ...card, round: 0 }).title, "Your card at Quayside Coffee is full");
    assert.match(rewardReady({ ...card, round: 0 }).body!, /Ask for a free coffee/);
    assert.notEqual(
        rewardReady({ ...card, round: 0 }).dedupeKey,
        rewardReady({ ...card, round: 1 }).dedupeKey,
    );
});

test("an expiring voucher names the shop, because that is the trip", () => {
    const notice = voucherExpiring({
        id: "r1",
        offerTitle: "Free pastry before 10am",
        offerSlug: "quayside-free-pastry",
        businessName: "Quayside Coffee",
    });

    assert.match(notice.title, /Quayside Coffee runs out tomorrow/);
    assert.equal(notice.href, "/offers/quayside-free-pastry");
});

test("a business leaving is said to the people who followed it", () => {
    const notice = followedBusinessClosed({ id: "b1", name: "Quayside Coffee" });

    assert.match(notice.title, /Quayside Coffee has left/);
    assert.equal(notice.href, "/dashboard");
    assert.equal(notice.dedupeKey, "business-closed:b1");
});

test("our own queue is one line a day, with the counts in it", () => {
    const notice = adminQueue({ day: "2026-11-13", businesses: 2, offers: 1, edits: 0, categories: 3 });

    assert.equal(notice.title, "6 things are waiting for you");
    assert.equal(notice.body, "2 businesses to review, 1 offer to review, 3 without a category.");
    assert.equal(notice.dedupeKey, "admin-queue:2026-11-13");

    assert.equal(
        adminQueue({ day: "2026-11-13", businesses: 1, offers: 0, edits: 0, categories: 0 }).title,
        "One thing is waiting for you",
    );
});

// ---------------------------------------------------------------------------
// Receipts
// ---------------------------------------------------------------------------

test("a used voucher names the place, the offer, and what to do about it", () => {
    const receipt = voucherUsed({
        id: "r1",
        offerTitle: "Free pastry before 10am",
        businessName: "Quayside Coffee",
    });

    // "offer", not "voucher": the customer reads this one
    // (docs/VOICE.md). voucher-used: stays as the dedupe key, which
    // nobody reads.
    assert.equal(receipt.title, "Offer used at Quayside Coffee");
    assert.match(receipt.body!, /Free pastry before 10am/);
    assert.match(receipt.body!, /while you're still there/);
    assert.equal(receipt.href, "/dashboard/offers");
    // Used once, for good.
    assert.equal(receipt.dedupeKey, "voucher-used:r1");
});

test("a claimed reward says whether the card carries on", () => {
    const card = {
        id: "c1",
        programId: "p1",
        businessName: "Quayside Coffee",
        reward: "a free coffee",
        round: 1,
    };

    assert.match(rewardGiven({ ...card, finished: false }).body!, /starts again from the next stamp/);
    assert.match(rewardGiven({ ...card, finished: true }).body!, /last of this card/);

    // The reward reads as a sentence whichever way it was typed.
    assert.match(rewardGiven({ ...card, finished: false }).body!, /^A free coffee —/);
});

test("a card that fills twice leaves two receipts, not one", () => {
    const card = {
        id: "c1",
        programId: "p1",
        businessName: "Quayside Coffee",
        reward: "a free coffee",
        finished: false,
    };

    assert.notEqual(
        rewardGiven({ ...card, round: 1 }).dedupeKey,
        rewardGiven({ ...card, round: 2 }).dedupeKey,
    );
});


// Suspension and restoration are keyed on the moment rather than on the
// thing, because one business can come down and go back up more than
// once — and a key of "business:{id}:suspended" would silence every
// suspension after the first.
test("a business hears about every time it comes down, not only the first", () => {
    const first = businessSuspended(business, "2026-11-15T09:00:00Z", { reason: "unreachable" });
    const second = businessSuspended(business, "2027-02-03T09:00:00Z", { reason: "complaints" });

    assert.notEqual(first.dedupeKey, second.dedupeKey);
    assert.match(first.body!, /haven't heard back/);
    assert.match(second.body!, /wasn't honoured/);
    assert.equal(first.href, "/business/b-1", "to the page that says why");

    const back = businessRestored(business, "2026-11-16T09:00:00Z");
    assert.notEqual(back.dedupeKey, first.dedupeKey);
    assert.equal(back.title, "Dublin Pub is back on Promotello");
});

test("a suspended offer is told the cause and keeps its claimed vouchers", () => {
    const down = offerSuspended(offer, "2026-11-15T09:00:00Z", { reason: "no-longer-available" });

    assert.equal(down.title, "“Free pastry” is off the site for now");
    assert.match(down.body!, /doesn't look to be available/);
    assert.equal(down.href, "/business/b-1/offers");

    // No reason recorded at all still says the true thing.
    assert.match(offerSuspended(offer, "x").body!, /already claimed still work/);

    assert.equal(offerRestored(offer, "x").title, "“Free pastry” is back");
});
