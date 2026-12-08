import test from "node:test";
import assert from "node:assert/strict";

import { BIO_ACCENTS, BIO_DEFAULT_ACCENT, BIO_KINDS, DEFAULT_ORDER, arrangement, bioAccent, canMove, droppedOn, inkOn, moved, noticeShowing, offersPinned, tidyUrl, type BioSection, waUrl } from "@/lib/bio-sections";

// A business that has never opened the screen has no rows at all, and
// must keep exactly the page it had before any of this existed.
test("no saved rows means the default order, all showing", () => {
    const sections = arrangement([]);

    assert.deepEqual(
        sections.map((section) => section.kind),
        [...DEFAULT_ORDER],
    );
    assert.ok(sections.every((section) => section.enabled));
});

test("a saved arrangement is used, in its own order", () => {
    const sections = arrangement([
        { kind: "find_us", position: 0, enabled: true },
        { kind: "offers", position: 1, enabled: false },
    ]);

    assert.equal(sections[0].kind, "find_us");
    assert.equal(sections[1].kind, "offers");
    assert.equal(sections[1].enabled, false);
});

// The one that bites later: a kind added to the product after somebody
// arranged their page would be invisible to them forever.
test("a kind they have never seen appears at the bottom, switched on", () => {
    const sections = arrangement([
        { kind: "offers", position: 0, enabled: true },
        { kind: "find_us", position: 1, enabled: true },
    ]);

    assert.equal(sections.length, BIO_KINDS.length);
    assert.deepEqual(sections.slice(0, 2).map((s) => s.kind), ["offers", "find_us"]);

    const photos = sections.find((section) => section.kind === "photos");
    assert.ok(photos);
    assert.equal(photos.enabled, true);
});

test("a row we no longer have is ignored rather than rendered", () => {
    const sections = arrangement([
        { kind: "a_kind_we_dropped", position: 0, enabled: true },
        { kind: "offers", position: 1, enabled: true },
    ]);

    assert.ok(sections.every((section) => (section.kind as string) !== "a_kind_we_dropped"));
    assert.equal(sections[0].kind, "offers");
});

test("moving renumbers from zero, so positions cannot drift", () => {
    const start = arrangement([]);
    const after = moved(start, "stamp_card", -1);

    assert.equal(after[1].kind, "stamp_card");
    assert.equal(after[2].kind, "offers");
    assert.deepEqual(
        after.map((section) => section.position),
        after.map((_, index) => index),
    );
});

test("moving off either end changes nothing", () => {
    const start = arrangement([]);
    const first = start[0].kind;
    const last = start[start.length - 1].kind;

    assert.equal(moved(start, first, -1)[0].kind, first);
    assert.equal(moved(start, last, 1)[start.length - 1].kind, last);
});

// A bio page that can carry a javascript: url can carry anything.
test("only http and https survive", () => {
    assert.equal(tidyUrl("javascript:alert(1)"), null);
    assert.equal(tidyUrl("data:text/html,hi"), null);
    assert.equal(tidyUrl(""), null);
    assert.equal(tidyUrl("not a url"), null);
    assert.ok(tidyUrl("https://example.com")?.startsWith("https://"));
});

test("a bare domain is assumed to be https", () => {
    assert.equal(tidyUrl("example.com/menu"), "https://example.com/menu");
});

test("a notice is up all through its last day and gone after", () => {
    const notice = "Closed Sunday 24th";

    assert.equal(noticeShowing(notice, "2026-11-24", new Date("2026-11-24T18:00:00Z")), notice);
    assert.equal(noticeShowing(notice, "2026-11-24", new Date("2026-11-25T09:00:00Z")), null);
    assert.equal(noticeShowing(notice, null, new Date("2030-01-01T00:00:00Z")), notice);
    assert.equal(noticeShowing("   ", "2030-01-01"), null);
});

// 07… is how a UK number is written, not how it is dialled from abroad,
// which is what a wa.me link is.
test("a uk mobile becomes an international whatsapp link", () => {
    assert.equal(waUrl("07700 900123"), "https://wa.me/447700900123");
    assert.equal(waUrl("+44 7700 900123"), "https://wa.me/447700900123");
    assert.equal(waUrl("123"), null);
});

test("an accent falls back to coral rather than to nothing", () => {
    assert.equal(bioAccent(null), BIO_DEFAULT_ACCENT);
    assert.equal(bioAccent(""), BIO_DEFAULT_ACCENT);
    assert.equal(bioAccent("rgb(1,2,3)"), BIO_DEFAULT_ACCENT);
    assert.equal(bioAccent("#1F4034"), "#1F4034");
});

// A row nobody can read is worse than one in the wrong colour.
// DESIGN.md: ink text on all eight shop accents. The quick luminance
// this used to do got coral wrong -- bright in the green channel,
// dark to the eye -- and chose white, which lands at 2.5:1. Ink on
// that same coral is 6.6:1, so the arithmetic agrees with the design
// rather than the rule being typed in beside it.
test("every shop accent takes ink", () => {
    for (const accent of BIO_ACCENTS) {
        assert.equal(inkOn(accent.hex), "#151412", `${accent.label} ${accent.hex}`);
    }
});

test("a dark colour still takes paper", () => {
    assert.equal(inkOn("#151412"), "#FFFFFF");
    assert.equal(inkOn("#17233B"), "#FFFFFF");
});

// A live offer is pinned to the top, because the editor's row says it
// is: "always shown first when you have one". The words came from
// mockup 59 and described nothing -- any row could be dragged
// anywhere -- so the rule was written to make them true.
test("a live offer is held at the top", () => {
    const order = arrangement([
        { kind: "hours", position: 0, enabled: true },
        { kind: "offers", position: 1, enabled: true },
        { kind: "find_us", position: 2, enabled: true },
    ]);

    const pinned = offersPinned(order, true);

    assert.equal(pinned[0].kind, "offers");
    assert.equal(pinned[0].position, 0);
    // And the rows that were saved keep their order behind it.
    // arrangement() fills in every other kind too, so compare only
    // the ones this test put there.
    assert.deepEqual(
        pinned.map((one) => one.kind).filter((kind) => ["hours", "find_us", "offers"].includes(kind)),
        ["offers", "hours", "find_us"],
    );
});

test("with nothing on, offers is an ordinary row", () => {
    const order = arrangement([
        { kind: "hours", position: 0, enabled: true },
        { kind: "offers", position: 1, enabled: true },
    ]);

    const asSaved = offersPinned(order, false);

    assert.equal(asSaved[0].kind, "hours");
    // There is nothing for it to be first with.
    assert.equal(canMove(asSaved, "offers", -1, false), true);
});

test("nothing can be dragged over a live offer", () => {
    const pinned = offersPinned(
        arrangement([
            { kind: "offers", position: 0, enabled: true },
            { kind: "stamp_card", position: 1, enabled: true },
            { kind: "menu", position: 2, enabled: true },
        ]),
        true,
    );

    // The offer cannot come down...
    assert.equal(canMove(pinned, "offers", 1, true), false);
    assert.equal(moved(pinned, "offers", 1, true)[0].kind, "offers");

    // ...and the row under it cannot climb over.
    assert.equal(canMove(pinned, "stamp_card", -1, true), false);
    assert.deepEqual(
        moved(pinned, "stamp_card", -1, true)
            .map((one) => one.kind)
            .filter((kind) => ["offers", "stamp_card", "menu"].includes(kind)),
        ["offers", "stamp_card", "menu"],
    );

    // Everything below it still moves freely.
    assert.equal(canMove(pinned, "menu", -1, true), true);
    assert.deepEqual(
        moved(pinned, "menu", -1, true)
            .map((one) => one.kind)
            .filter((kind) => ["offers", "stamp_card", "menu"].includes(kind)),
        ["offers", "menu", "stamp_card"],
    );
});

// Dropping a row, which the grip on each row has always implied.
test("a row dropped on another lands where a list would put it", () => {
    const sections: BioSection[] = [
        { kind: "offers", position: 0, enabled: true },
        { kind: "stamp_card", position: 1, enabled: true },
        { kind: "menu", position: 2, enabled: true },
        { kind: "website", position: 3, enabled: true },
    ];

    // Dragging down lands below the row you dropped on.
    assert.deepEqual(
        droppedOn(sections, "stamp_card", "website").map((s) => s.kind),
        ["offers", "menu", "website", "stamp_card"],
    );

    // Dragging up lands above it.
    assert.deepEqual(
        droppedOn(sections, "website", "stamp_card").map((s) => s.kind),
        ["offers", "website", "stamp_card", "menu"],
    );

    // The pinned offer does not move, and nothing goes above it.
    assert.deepEqual(
        droppedOn(sections, "offers", "menu", true).map((s) => s.kind),
        ["offers", "stamp_card", "menu", "website"],
    );
    assert.deepEqual(
        droppedOn(sections, "website", "offers", true).map((s) => s.kind),
        ["offers", "stamp_card", "menu", "website"],
    );

    // With no live offer the offers row is just a row.
    assert.deepEqual(
        droppedOn(sections, "offers", "menu", false).map((s) => s.kind),
        ["stamp_card", "menu", "offers", "website"],
    );

    // Positions are renumbered from zero, never left with gaps.
    assert.deepEqual(
        droppedOn(sections, "stamp_card", "website").map((s) => s.position),
        [0, 1, 2, 3],
    );
});
