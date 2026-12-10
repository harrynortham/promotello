// What a stamp card is, in one word.
//
// The rules themselves live in the database — add_stamp() and
// redeem_stamp_card_reward() are the only things that can refuse a stamp or
// finish a card (20261226090000_a_closed_card_gets_one_last_lap.sql).
// This is the reading of a card that every screen shows, written down
// once so the staff page, the customer's list and a card on its own
// never disagree about what somebody is holding.
//
// Imports nothing, so it unit tests on its own
// (tests/unit/stamp-card-state.test.ts).

export type StampCardCardState =
    // Filling, and the business is still handing this card out.
    | "collecting"
    // Filling, but closed: the last one they will get of these.
    | "last-lap"
    // Full. On a closed card this is as far as it goes.
    | "reward-ready"
    // Claimed and closed: finished for good, kept as history.
    | "finished";

export function cardState({
    stamps,
    stampsRequired,
    closed = false,
    finished = false,
}: {
    stamps: number;
    stampsRequired: number;
    // The programme has stopped taking new joiners.
    closed?: boolean;
    finished?: boolean;
}): StampCardCardState {
    if (finished) return "finished";
    if (stamps >= stampsRequired) return "reward-ready";

    return closed ? "last-lap" : "collecting";
}

// A finished card stays in the customer's list, under the cards they are
// still collecting on. Everything else keeps the order it arrived in.
export function liveCardsFirst(
    a: { finished?: boolean },
    b: { finished?: boolean },
) {
    return Number(a.finished ?? false) - Number(b.finished ?? false);
}

// The same reading, on the card's own page, where the reward is the
// headline above it and the person is holding the phone out (224).
// "the next one's on the house" is the list's and the staff page's,
// where what the reward is has not just been said.
export function cardPageLine(collected: number, required: number) {
    if (collected >= required) return "Card full. Show this when you pay and it's yours.";

    if (collected === 0) return "Show it when you pay for your first stamp.";

    const left = required - collected;

    return `${left} more and it's yours.`;
}

// The customer's list (76): a reward waiting is the thing to act on,
// and after that the card they used most recently is the one they are
// in the middle of.
export function byLatestStamp(
    a: { rewardReady: boolean; lastStampedAt: string | null },
    b: { rewardReady: boolean; lastStampedAt: string | null },
) {
    if (a.rewardReady !== b.rewardReady) return a.rewardReady ? -1 : 1;

    return (b.lastStampedAt ?? "").localeCompare(a.lastStampedAt ?? "");
}

// ---------------------------------------------------------------------------
// A wallet with more than a couple of cards in it
// ---------------------------------------------------------------------------
//
// Three groups, the way the vouchers wallet next door has three: what
// can be claimed now, what is being collected, and what is done. The
// order inside each is the question somebody opening their phone at a
// counter is asking — which can I use, and which am I closest to — so
// no screen has to decide it for itself.

export type StampCardGroup = "ready" | "collecting" | "finished";

export const STAMP_CARD_GROUPS: StampCardGroup[] = ["ready", "collecting", "finished"];

type Groupable = {
    stamps: number;
    stampsRequired: number;
    closed?: boolean;
    finished?: boolean;
    // When it was last stamped, and when it was finished, as ISO
    // strings. Both are only ever compared with each other.
    lastStampedAt?: string | null;
    finishedAt?: string | null;
};

export function groupOf(card: Groupable): StampCardGroup {
    const state = cardState(card);

    if (state === "finished") return "finished";
    if (state === "reward-ready") return "ready";

    return "collecting";
}

// How far round the card they are, as a fraction. A card past full is
// still one card's worth: what matters is that it is ready.
function progress(card: Groupable) {
    return card.stampsRequired > 0 ? Math.min(card.stamps / card.stampsRequired, 1) : 0;
}

// Most recently touched first, and a card nobody has stamped yet last.
function byLatest(a: string | null | undefined, b: string | null | undefined) {
    return (b ?? "").localeCompare(a ?? "");
}

export function groupCards<T extends Groupable>(cards: T[]): Record<StampCardGroup, T[]> {
    const of = (group: StampCardGroup) => cards.filter((card) => groupOf(card) === group);

    return {
        // The one they were last stamped on is the shop they were in
        // last, which is the reward they are most likely there to claim.
        ready: of("ready").sort((a, b) => byLatest(a.lastStampedAt, b.lastStampedAt)),
        // Closest to a reward first: the card worth getting out.
        collecting: of("collecting").sort(
            (a, b) => progress(b) - progress(a) || byLatest(a.lastStampedAt, b.lastStampedAt),
        ),
        // History, newest first.
        finished: of("finished").sort((a, b) => byLatest(a.finishedAt, b.finishedAt)),
    };
}

// The wallet as one list: what can be claimed, then what is closest to
// being claimed, then what is done with. A full card has the most
// stamps on it, so this is simply the order somebody would put them in
// themselves, with the cards they can no longer collect on at the end.
export function sortCards<T extends Groupable>(cards: T[]): T[] {
    const groups = groupCards(cards);

    return [...groups.ready, ...groups.collecting, ...groups.finished];
}

// What a card is, in one line, wherever one is needed.
//
// "8 stamps, then a free coffee" was the old shape, and it left the
// first half doing two jobs: a reader cannot tell whether eight is what
// they have or what they need, and "then" implies the reward follows
// the eighth stamp rather than being swapped for the full card. Both
// verbs are now said out loud, and the reward reads as a thing they
// get rather than a price they pay.
export function cardLine(stampsRequired: number, reward: string) {
    const lower = reward.charAt(0).toLowerCase() + reward.slice(1);

    return `Collect ${stampsRequired} ${stampsRequired === 1 ? "stamp" : "stamps"}, get ${lower}`;
}

// The one line under the stamps on a place's page, in the words
// somebody would use rather than a score. cardLine() above says what
// the card is worth; this says how far along it is.
//
// Tested on its own because it has already been lost once: the page
// was rebuilt to mockup 142, every measurement was checked against
// the mockup, and this sentence quietly went missing along the way.
// Six e2e tests caught it, which is six times the cost of a unit one.
export function stampCardLine(collected: number, required: number) {
    const left = required - collected;

    // "4 more and the next one's on the house" -- what is left, and
    // what it is for. "6 of 10" on its own makes a person do the sums.
    return left > 0
        ? `${collected} of ${required}. ${left} more and the next one's on the house.`
        : `${required} of ${required}. Ready to claim.`;
}

// The line on the card itself (mockups 132 and 133). Not the same
// sentence as cardLine() or stampCardLine(): those are read on a page
// where the count is not otherwise shown, and this one sits directly
// under the stamps, which already say how many there are.
export function cardFaceLine(collected: number, required: number, businessName?: string) {
    if (collected >= required) return "Ready to claim. Show this when you pay.";

    // "goes on", not "'s on the card". Joining gives no stamp -- nothing
    // in add_stamp_to_card() or the join path puts one on -- so a card
    // reading "Your first stamp's on the card." above an empty row of
    // four was telling the customer something that had not happened
    // (M4). "Show it when you pay" is how a stamp is got (VOICE.md).
    if (collected === 0) {
        return businessName
            ? `Welcome to ${businessName}. Show it when you pay for your first stamp.`
            : "Show it when you pay for your first stamp.";
    }

    const left = required - collected;

    return `${left} more and the next one's on the house.`;
}
