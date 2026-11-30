import assert from "node:assert/strict";
import { test } from "node:test";

import { fillIn, whatIsWrongWith } from "@/lib/automation-message";
import {
    automationDetails,
    isOn,
    messageFor,
    placeholdersFor,
    type AutomationKind,
} from "@/lib/automations";

const kinds = Object.keys(automationDetails) as AutomationKind[];

// A migration can only write rows for businesses that already exist.
// A business that signs up tomorrow has no row, and "no row" must not
// mean "off" for something that was on for everybody else.
test("no row means the kind's own default, not off", () => {
    assert.equal(isOn("new_offer", null), true);
    assert.equal(isOn("card_welcome", undefined), true);
    assert.equal(isOn("reward_ready", null), true);

    // And the ones a business opts into stay off until they do.
    assert.equal(isOn("nearly_there", null), false);
    assert.equal(isOn("winback", null), false);
    assert.equal(isOn("birthday", null), false);
});

test("a saved row wins over the default, both ways", () => {
    assert.equal(isOn("new_offer", { enabled: false }), false);
    assert.equal(isOn("winback", { enabled: true }), true);
});

test("every kind has words, and a saved line replaces them", () => {
    for (const kind of kinds) {
        assert.ok(messageFor(kind, null).length >= 20, kind);
    }

    assert.equal(
        messageFor("winback", { message: "Pop back in and the next one's on us." }),
        "Pop back in and the next one's on us.",
    );

    // Blank is not a message.
    assert.equal(messageFor("winback", { message: "   " }), automationDetails.winback.defaultMessage);
});

// The three stamp card messages are about a card somebody already
// holds, so they go out as service messages and are never held back.
test("the shapes agree with what each kind is", () => {
    assert.deepEqual(
        kinds.filter((kind) => automationDetails[kind].service),
        ["card_welcome", "reward_ready"],
    );

    assert.deepEqual(
        kinds.filter((kind) => automationDetails[kind].card),
        ["card_welcome", "nearly_there", "reward_ready"],
    );

    assert.deepEqual(
        kinds.filter((kind) => automationDetails[kind].reward),
        ["winback", "welcome", "birthday", "brought_a_friend"],
    );
});

// Only a kind that issues a voucher has a reward to issue.
test("a reward exists exactly where one is given", () => {
    for (const kind of kinds) {
        const shape = automationDetails[kind];
        assert.equal(shape.reward, shape.defaultReward !== null, kind);
    }
});

// Our own words have to survive being filled in. A default that
// leaves "{stamps left}" in somebody's inbox is a default nobody
// checked.
test("every default message renders with real values and keeps no braces", () => {
    const values = {
        business: "Odd Sock Coffee",
        reward: "a free coffee",
        "stamps left": "3",
        offer: "Free flat white with any breakfast",
    };

    for (const kind of kinds) {
        const line = fillIn(automationDetails[kind].defaultMessage, values);

        assert.doesNotMatch(line, /[{}]/, kind);
        assert.ok(line.length >= 20, `${kind}: ${line}`);
        // No double spaces or a space before a full stop.
        assert.doesNotMatch(line, /\s{2}|\s[.,]/, `${kind}: ${line}`);
    }
});

// And they have to pass the validator a business is held to.
test("our words would pass our own check", () => {
    for (const kind of kinds) {
        assert.equal(whatIsWrongWith(automationDetails[kind].defaultMessage), null, kind);
    }
});

// {reward} is whatever the business typed into the reward field --
// "A free coffee of your choice", not "coffee". A default that reads
// "your next {reward}" becomes "your next A free coffee of your
// choice", which is how this was found: by looking at the page with
// a real reward in it rather than the tidy one in the test.
test("no default treats the reward as a bare noun", () => {
    for (const kind of kinds) {
        const words = automationDetails[kind].defaultMessage;

        assert.doesNotMatch(words, /\b(your|the|a|an|next)\s+\{reward\}/i, `${kind}: ${words}`);
    }
});

test("the defaults read properly with a real reward", () => {
    const real = "A free coffee of your choice";

    for (const kind of kinds) {
        const line = fillIn(automationDetails[kind].defaultMessage, {
            business: "Harbour Grind",
            reward: real,
            "stamps left": "7",
            offer: "Free pastry before 10am",
        });

        // A capitalised phrase dropped mid-sentence is the tell.
        assert.doesNotMatch(line, /\w\s+A free coffee/, `${kind}: ${line}`);
    }
});

// The switch is its own small form and sends only the switch. A
// reward kind toggled on for the first time has no saved reward and
// no reward field, and the save used to reject it as invalid -- so
// none of the four could be turned on from the switch at all.
//
// The rule that fixes it: a reward kind always has a reward to fall
// back on.
test("every reward kind has a default to fall back on", () => {
    for (const kind of kinds) {
        const shape = automationDetails[kind];

        if (!shape.reward) continue;

        assert.ok(shape.defaultReward, kind);
        assert.ok(shape.defaultReward!.trim().length >= 3, kind);
        assert.ok(shape.defaultReward!.trim().length <= 120, kind);
    }
});

// Offering every placeholder on every message is how {stamps left}
// turned up on "bring a friend", where there is no card and no
// number to put in it.
test("each message offers only the placeholders that mean something", () => {
    assert.deepEqual(placeholdersFor("card_welcome"), ["business", "reward", "stamps left"]);
    assert.deepEqual(placeholdersFor("nearly_there"), ["business", "reward", "stamps left"]);

    // A full card has none left to collect.
    assert.deepEqual(placeholdersFor("reward_ready"), ["business", "reward"]);

    // No card, so no stamps.
    assert.deepEqual(placeholdersFor("brought_a_friend"), ["business", "reward"]);
    assert.deepEqual(placeholdersFor("welcome"), ["business", "reward"]);
    assert.deepEqual(placeholdersFor("birthday"), ["business", "reward"]);
    assert.deepEqual(placeholdersFor("winback"), ["business", "reward"]);

    // And the one with no reward, which has an offer instead.
    assert.deepEqual(placeholdersFor("new_offer"), ["business", "offer"]);
});

test("a placeholder that means nothing here is refused", () => {
    const wrong = whatIsWrongWith(
        "Thanks for bringing a friend. {stamps left} more to go for you.",
        placeholdersFor("brought_a_friend"),
    );

    assert.match(wrong!, /\{stamps left\} doesn't mean anything/);
    assert.match(wrong!, /\{business\}/);
});

// Every default has to pass its own message's check, not the loose one.
test("our words only use the placeholders their own message allows", () => {
    for (const kind of kinds) {
        assert.equal(
            whatIsWrongWith(automationDetails[kind].defaultMessage, placeholdersFor(kind)),
            null,
            kind,
        );
    }
});
