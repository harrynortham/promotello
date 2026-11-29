import assert from "node:assert/strict";
import { test } from "node:test";

import { FOUNDING_MEMBER_LIMIT, FOUNDING_TRIAL_DAYS, TRIAL_DAYS, freeFor, plans } from "@/lib/billing";
import { DIRECTORY_ENABLED } from "@/lib/features";
import {
    DEFAULT_SENDER,
    followUpSubject,
    outreachDm,
    outreachFollowUp,
    outreachMessage,
    outreachSubject,
    ownNumbers,
    personalOpening,
    signOff,
    outreachLetter,
} from "@/lib/preview-email";

const preview = {
    businesses: {
        name: "Little Loaf",
        categories: { name: "Bakeries" },
        business_locations: [
            {
                city: "Bristol",
                region: "Gloucester Road",
                cities: { name: "Bristol" },
                areas: { name: "Gloucester Road" },
            },
        ],
    },
    token: "11111111-2222-3333-4444-555555555555",
} as unknown as Parameters<typeof outreachMessage>[0]["preview"];

const email = (over: Partial<Parameters<typeof outreachMessage>[0]> = {}) =>
    outreachMessage({ preview, placesLeft: 38, contactName: "Sam", ...over });

// --- The first email ------------------------------------------------

test("the subject names the preview and the business", () => {
    assert.equal(outreachSubject(preview), "Little Loaf, I built you a preview");
});

test("the follow-up is a reply, not a second cold email", () => {
    // Same thread, so it arrives under the first one rather than as
    // another unknown sender.
    assert.equal(followUpSubject(preview), "Re: Little Loaf, I built you a preview");
});

test("the personal line is a paragraph of its own", () => {
    // It is the one thing in the email that could not have been sent to
    // anybody else, and standing alone is how that reads as noticing
    // rather than as a mail merge.
    const body = email({ personalLine: "Your window display is the best on the road." });

    assert.match(body, /\n\nYour window display is the best on the road\.\n\nI've built a preview/);
});

test("a personal line with no full stop is given one", () => {
    const body = email({ personalLine: "  Your window display is the best on the road  " });

    assert.match(body, /\n\nYour window display is the best on the road\.\n/);

    // Punctuation it already has is left alone.
    assert.match(email({ personalLine: "Who bakes the sourdough?" }), /\n\nWho bakes the sourdough\?\n/);
});

test("without one the greeting runs straight into the preview", () => {
    const body = email({ personalLine: null });

    assert.match(body, /^Hi Sam,\n\nI've built a preview/);
    assert.doesNotMatch(body, /\n\n\n/, "no empty paragraph where the line would have been");
    assert.equal(personalOpening("   "), "", "whitespace is no line at all");
});

test("with no name it greets them anyway", () => {
    assert.match(email({ contactName: null }), /^Hi there,/);
});

// Outreach stopped mentioning the directory when the directory
// stopped being reachable (lib/features.ts). These tests check the
// sentence that is sent now; the directory wording comes back with the
// flag, and these come back with it.
test("the directory is named by its town, not by Bristol", { skip: !DIRECTORY_ENABLED }, () => {
    // Nothing in the product is Bristol-only (docs/MULTI-CITY.md), and a
    // hardcoded town is wrong the day a second one opens.
    assert.match(email(), /our Bristol directory/);

    const bath = {
        ...preview,
        businesses: { ...preview.businesses, business_locations: [{ city: "Bath", cities: { name: "Bath" } }] },
    } as typeof preview;

    assert.match(outreachMessage({ preview: bath, placesLeft: 38, contactName: "Sam" }), /our Bath directory/);
});

// One name per thing (VOICE.md), and the name is the one VOICE.md uses
// in its own example: "a stamp card that never gets lost in a coat
// pocket". The email used to insist on "stamp card" while the DM said
// "stamp card", which is the thing that rule exists to stop.
test("the email and the DM call the card the same thing", () => {
    const body = email();

    assert.match(body, /stamp card/);
    assert.match(outreachDm(dmArgs), /stamp card/);
    assert.doesNotMatch(body, /phone offers/i, "never phone offers");
});

test("the founding places are named while there are some", () => {
    const body = email({ placesLeft: 38 });

    assert.match(body, new RegExp(`first ${FOUNDING_MEMBER_LIMIT} businesses`));
    assert.match(body, new RegExp(`free for ${freeFor(FOUNDING_TRIAL_DAYS)}`));
    assert.match(body, new RegExp(`${plans.pro_founding_monthly.price} a month instead of ${plans.pro_monthly.price}`));
});

test("once they are gone it offers the ordinary trial instead", () => {
    // Naming a thing nobody can have is a reason to stop reading.
    for (const placesLeft of [0, null]) {
        const body = email({ placesLeft });

        assert.doesNotMatch(body, /founding/i);
        assert.match(body, new RegExp(`free for ${freeFor(TRIAL_DAYS)}`));
    }
});

test("it promises the link is private, and offers a way out", () => {
    const body = email();

    assert.match(body, /The preview is private/);
    assert.match(body, /Not for you\? Reply and I'll delete it/);
});



// --- The follow-up ---------------------------------------------------

const followUp = (over: Partial<Parameters<typeof outreachFollowUp>[0]> = {}) =>
    outreachFollowUp({ preview, placesLeft: 38, contactName: "Sam", ...over });

test("both emails end with a sign-off, and leave the small print to the signature", () => {
    // Two different things. The sign-off ends the letter; the signature
    // is the block a business email has to carry. A letter that stops
    // dead at its last sentence and goes straight into a registered
    // office reads like a notice rather than a note.
    for (const body of [email(), followUp()]) {
        assert.match(body, /\n\nCheers,\nHarry$/, "ends on the sign-off");
        assert.doesNotMatch(body, /17546946/, "no registered office in the body");
        assert.doesNotMatch(body, /Founder/, "and no signature block");
    }
});
test("the follow-up is short, and carries the link again", () => {
    const body = followUp();

    assert.match(body, /^Hi Sam,/);
    assert.match(body, /Your preview of Little Loaf is still waiting/);
    assert.match(body, /business\/preview\//);
    assert.match(body, /Reply "no thanks" and I'll delete it/);
});

test("the follow-up drops its founding sentence the same way", () => {
    assert.match(followUp({ placesLeft: 12 }), new RegExp(`12 of the ${FOUNDING_MEMBER_LIMIT} founding places`));
    assert.doesNotMatch(followUp({ placesLeft: 0 }), /founding/i);
    assert.doesNotMatch(followUp({ placesLeft: null }), /founding/i);
});

// --- Both ------------------------------------------------------------

test("neither carries an unfilled placeholder or a double space", () => {
    for (const body of [email(), email({ personalLine: "A true sentence." }), followUp(), followUp({ placesLeft: 0 })]) {
        assert.doesNotMatch(body, /\{\{|\{[a-z ]+\}/, "nothing left to fill in");
        assert.doesNotMatch(body, /[^\n] {2}/, "no double spaces");
        assert.doesNotMatch(body, /undefined|null|NaN/, "nothing leaked from a missing value");
    }
});

// --- The Instagram DM ------------------------------------------------

const dmArgs = { preview, sender: "Harry Northam", placesLeft: 38, contactName: "Sam" };

test("the DM opens by saying who is writing", () => {
    // A cold DM from an account nobody knows is read as a scam unless a
    // person is attached to it in the first line.
    assert.match(outreachDm(dmArgs), /^Hi Sam, I'm Harry, founder of Promotello\./);
});

test("with no contact name a DM greets the business, not 'there'", () => {
    // It is the shop's own account: "Hi there" in a DM reads like it was
    // fired at a list, where the shop's name reads like it was not.
    assert.match(outreachDm({ ...dmArgs, contactName: null }), /^Hi Little Loaf, I'm Harry/);
});

test("the opener carries no link at all", () => {
    // A cold DM with a link in it is the shape of every scam people are
    // told to ignore. It asks, and the link goes in the reply.
    const opener = outreachDm({ ...dmArgs, variant: "opener" });

    assert.ok(!opener.includes("http"), opener);
    assert.match(opener, /Want me to send it\?$/);
    assert.ok(!opener.includes("\n"), "one paragraph, because a DM is read in a second");
});

test("the full DM carries the link and the offer", () => {
    const dm = outreachDm(dmArgs);

    // No handle on this fixture, so it falls back to the preview
    // page. The link a real lead gets is tested below.
    assert.match(dm, /business\/preview\//);
    // The bio link leads now: this goes to a business on Instagram,
    // where the one link they are allowed is a problem they already
    // have.
    assert.match(dm, /a free link for your Instagram bio/);
    assert.match(dm, /stamp card/);
    assert.match(dm, /It tells you what people tapped/);
    assert.match(
        dm,
        DIRECTORY_ENABLED
            ? /the Bristol directory too, with a QR poster/
            : /Claim it and you get a QR poster for your window/,
    );
    assert.match(dm, new RegExp(`first ${FOUNDING_MEMBER_LIMIT} businesses get Pro free for ${freeFor(FOUNDING_TRIAL_DAYS)}`));
    assert.match(dm, /Not for you\? Just say and I'll delete it\./);
});

test("the full DM signs off; the opener does not", () => {
    // A sign-off under a one-line question is a letter pretending to be
    // a message. Under a message that ran to a few paragraphs it is
    // just how you end one.
    assert.match(outreachDm(dmArgs), /\n\nCheers,\nHarry$/);
    assert.doesNotMatch(outreachDm({ ...dmArgs, variant: "opener" }), /Cheers/);
});

test("the personal line reaches both DMs", () => {
    const personalLine = "Your sourdough is the best on the road";

    // In the opener it sits between two sentences, so it needs the stop.
    assert.match(
        outreachDm({ ...dmArgs, personalLine, variant: "opener" }),
        /founder of Promotello\. Your sourdough is the best on the road\. I've made/,
    );

    // In the full one it is a paragraph of its own.
    assert.match(
        outreachDm({ ...dmArgs, personalLine, variant: "full" }),
        /\n\nYour sourdough is the best on the road\.\n\n/,
    );
});

test("a DM with no sender name still says who it is from", () => {
    assert.match(outreachDm({ ...dmArgs, sender: DEFAULT_SENDER }), /^Hi Sam, I'm from Promotello\./);
});

test("the DM names the town it is actually in", { skip: !DIRECTORY_ENABLED }, () => {
    const bath = {
        ...preview,
        businesses: { ...preview.businesses, business_locations: [{ city: "Bath", cities: { name: "Bath" } }] },
    } as typeof preview;

    assert.match(outreachDm({ ...dmArgs, preview: bath }), /the Bath directory/);
    assert.match(outreachDm({ ...dmArgs, preview: bath, variant: "opener" }), /our Bath directory/);
    // The opener names it too: a directory with no town in it is a
    // website, and the whole argument is that this one is local.
});

test("without a name it is the team, and it says thanks rather than cheers", () => {
    assert.deepEqual(signOff(DEFAULT_SENDER), ["Thanks,", DEFAULT_SENDER]);
    assert.deepEqual(signOff("Harry Northam"), ["Cheers,", "Harry"]);
    assert.deepEqual(signOff("  Harry  "), ["Cheers,", "Harry"]);
});

test("it sends them to their own numbers, and promises nothing to adjudicate", () => {
    const line = ownNumbers("Harry Northam");

    assert.match(line, /take my word for any of it/);
    assert.match(line, /how many customers Promotello actually sent you/);

    // A refund has to be adjudicated, and "nobody came in through it"
    // is a judgement two people can read differently.
    assert.ok(!/refund|money back|guarantee/i.test(line));
});

test("it speaks as a person or as the team, like the introduction does", () => {
    const person = ownNumbers("Harry Northam");
    const team = ownNumbers(DEFAULT_SENDER);

    assert.match(person, /take my word/);
    assert.match(person, /tell me/);

    assert.match(team, /take our word/);
    assert.match(team, /tell us/);
    assert.ok(!/take my word|\btell me\b/.test(team));
});

test("the DM leaves the numbers line to the email", () => {
    // Short enough to read in a second is the whole point of a DM.
    const dm = outreachDm({ ...dmArgs, placesLeft: 37 });

    assert.ok(!dm.includes("take my word"));
    assert.ok(dm.length < 600, `a DM should stay short, this one is ${dm.length}`);
});

// "50 of the 50 places left" is a sentence that says nobody has taken
// one. The first email has always guarded against it; the follow-up
// names a count, so it needs the same guard.
test("the follow-up does not say nobody has joined", () => {
    const untouched = outreachFollowUp({ preview, placesLeft: FOUNDING_MEMBER_LIMIT, contactName: "Sam" });

    assert.doesNotMatch(untouched, new RegExp(`${FOUNDING_MEMBER_LIMIT} of the ${FOUNDING_MEMBER_LIMIT}`));
    assert.match(untouched, /A founding place comes with/);
    assert.match(untouched, new RegExp(`Pro free for ${freeFor(FOUNDING_TRIAL_DAYS)}`));

    // Once some have gone, the count is worth saying.
    assert.match(
        outreachFollowUp({ preview, placesLeft: 31, contactName: "Sam" }),
        new RegExp(`31 of the ${FOUNDING_MEMBER_LIMIT} founding places are left`),
    );
});

// "The Bristol directory" is a place in general. "The Gloucester Road
// page" is the one they are standing on — and it exists, at
// /explore/[city]/[area], so this is not a filter described generously.
test("it names their street, not just their city", { skip: !DIRECTORY_ENABLED }, () => {
    const body = email();

    assert.match(body, /on the Gloucester Road page of our Bristol directory/);
    assert.ok(!body.includes("in our Bristol directory too"));
});

// An area we could not resolve falls back rather than writing "the
// undefined page", which is the failure this shape invites.
test("a lead with no area still reads correctly", { skip: !DIRECTORY_ENABLED }, () => {
    const nowhere = {
        ...preview,
        businesses: {
            ...preview.businesses,
            business_locations: [{ city: "Bristol", cities: { name: "Bristol" } }],
        },
    } as typeof preview;

    const body = outreachMessage({ preview: nowhere, placesLeft: 38, contactName: "Sam" });

    assert.match(body, /in our Bristol directory/);
    assert.ok(!body.includes("undefined"));
    assert.ok(!body.includes("null"));
});

// The guarantee was written, tested, and never wired into the email
// that goes out — so the one answer to "why risk it" from a company
// nobody has heard of sat in lib doing nothing for months.
test("the email carries the guarantee", () => {
    const body = email();

    assert.match(body, /don't have to take my word/i);
    assert.match(body, /zero after a month/i);
});

// Before the price, not after it: the reason to believe has to land
// before the ask does.
test("the guarantee comes before the founding price", () => {
    const body = email();

    assert.ok(body.indexOf("take my word") < body.indexOf("first 50 businesses"));
});

// --- Once the page is built -----------------------------------------
//
// A page is built at the address it will keep and is in no listing, no
// search and no index until it is claimed (lib/indexing.ts). The email
// has to say that nobody can find it, because that is the offer rather
// than a caveat. Everything above still has to be true of a lead whose
// page has not been built, which is why the fixture at the top has no
// listed_at and why these use their own.

const builtPreview = {
    ...preview,
    businesses: {
        ...preview.businesses,
        slug: "little-loaf-gloucester-road-bristol-ab12cd",
        listed_at: "2026-11-24T09:00:00.000Z",
    },
} as typeof preview;

const builtEmail = (over: Partial<Parameters<typeof outreachMessage>[0]> = {}) =>
    outreachMessage({ preview: builtPreview, placesLeft: 38, contactName: "Sam", ...over });

test("the subject says a page was built, never that it is live", () => {
    assert.equal(outreachSubject(builtPreview), "Little Loaf, I built you a page");
    assert.equal(outreachSubject(preview), "Little Loaf, I built you a preview");
});

test("it points at the page at the address it will keep", () => {
    assert.match(builtEmail(), /\/businesses\/little-loaf-gloucester-road-bristol-ab12cd/);
});

test("it still carries the claim link, which is the one that hands it over", () => {
    assert.match(builtEmail(), /no form to fill in/);
    assert.match(builtEmail(), /11111111-2222-3333-4444-555555555555/);
});

// The page is unlisted. Saying it is live, or that they are already in
// the directory, would be false — and claiming is exactly what changes
// that, so it is the offer.
test("it says nobody can find it yet, and never that it is live", () => {
    const body = builtEmail();

    assert.match(body, /Nobody else can find it yet/);
    assert.match(body, /not on Google until you claim it/);
    assert.doesNotMatch(body, /already live/);
    assert.doesNotMatch(body, /already on the Gloucester Road page/);
    assert.doesNotMatch(body, /public whether or not you claim it/);
});

test("claiming is still what it asks for", () => {
    // What claiming gets them changed when the directory went dark: it
    // is being findable at all, rather than being on a street page.
    assert.match(
        builtEmail(),
        DIRECTORY_ENABLED
            ? /Claim it and you're on the Gloucester Road page of our Bristol directory/
            : /Claim it and Google can find you on it too/,
    );
});

// The thing this phase was really checking for. Outreach is going out
// now, and a letter promising a directory that redirects home is the
// one rule docs/VOICE.md keeps whatever the tone.
test("outreach never promises the directory while it is switched off", { skip: DIRECTORY_ENABLED }, () => {
    const letter = outreachLetter({ preview: builtPreview, contactName: "Sam", personalLine: null });

    for (const body of [
        email(),
        builtEmail(),
        letter,
        outreachDm(dmArgs),
        outreachDm({ ...dmArgs, variant: "opener" }),
    ]) {
        const hit = body.split("\n").find((line) => /directory/i.test(line));
        assert.equal(hit, undefined, `still promises the directory: ${hit}`);
    }
});

test("an unbuilt lead still gets the preview wording, every word of it", () => {
    const body = email();

    assert.match(body, /I've built a preview of Little Loaf/);
    assert.match(body, /The preview is private/);
    assert.doesNotMatch(body, /Nobody else can find it yet/);
});

test("the follow-up says it is built and that nobody can find it", () => {
    const chased = outreachFollowUp({ preview: builtPreview, placesLeft: 38, contactName: "Sam" });

    assert.match(chased, /page is built and still waiting for you/);
    assert.match(chased, /nobody can find it until you do/);
});

// A DM carrying /business/preview/jinzu-<36-character-token> is the
// shape of every link people are told not to tap. The same claim at
// promotello.com/@jinzu leads with their name, and the token does the
// same work on both.
test("a DM points at their own address when there is one", () => {
    const withHandle = {
        ...preview,
        businesses: {
            ...preview.businesses,
            // Built, which is what makes /@handle readable at all.
            listed_at: "2026-11-24T09:00:00Z",
            business_handles: [
                { handle: "oldloaf", is_current: false },
                { handle: "littleloaf", is_current: true },
            ],
        },
    } as typeof preview;

    const dm = outreachDm({ ...dmArgs, preview: withHandle });

    assert.match(dm, /promotello\.com\/@littleloaf\?c=11111111-2222-3333-4444-555555555555/);
    assert.ok(!dm.includes("/business/preview/"), dm);
});

test("a handle they have retired is not the one written to", () => {
    const retired = {
        ...preview,
        businesses: {
            ...preview.businesses,
            business_handles: [{ handle: "oldloaf", is_current: false }],
        },
    } as typeof preview;

    // Nothing current, so the preview link rather than a dead address.
    assert.match(outreachDm({ ...dmArgs, preview: retired }), /business\/preview\//);
});

// Until a page is published, nothing can read the business row -- that
// is the unlisted-until-claimed rule -- so /@theirhandle is a dead
// link and the preview page is the only address that works.
test("a DM about an unpublished page uses the preview link", () => {
    const notBuilt = {
        ...preview,
        businesses: {
            ...preview.businesses,
            listed_at: null,
            business_handles: [{ handle: "littleloaf", is_current: true }],
        },
    } as typeof preview;

    const dm = outreachDm({ ...dmArgs, preview: notBuilt });

    assert.match(dm, /business\/preview\//);
    assert.ok(!dm.includes("/@littleloaf"), dm);
});
