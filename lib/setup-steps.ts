// What is left to do on a business's page, in the order it is worth
// doing, as plain data so the rules can be tested without rendering
// anything.
//
// One list, read by two screens: the setup flow at
// /business/setup/<id>, which walks them through it a step at a time,
// and the checklist on Today (docs/restyle/mockups/91 to 93), which
// shows the same eight as a card. Today used to build its own list of
// eleven with its own words; there is one source now.

export type SetupStepId =
    | "handle"
    | "colour"
    | "logo"
    | "description"
    | "place"
    | "hours"
    | "bio_link"
    | "offer"
    | "poster";

export type SetupState = {
    // Both of these have an answer before anybody is asked -- the
    // handle from a trigger, the colour from a null meaning lime -- so
    // "done" is whether they have been asked, not whether there is a
    // value (20270329090000).
    choseHandle: boolean;
    choseColour: boolean;
    hasLogo: boolean;
    hasDescription: boolean;
    // One step on the page, two things in the database, and both are
    // needed: an address with no hours is a door with no opening time.
    hasAddress: boolean;
    hasHours: boolean;
    // Nothing can see inside somebody's Instagram bio, so this is the
    // one step that cannot be worked out from what they have. Pressing
    // "Copy my link" is taken as the answer -- it is the only moment we
    // know about, and a step that can never be ticked is worse than one
    // ticked a little early.
    copiedLink: boolean;
    hasOffer: boolean;
    hasPoster: boolean;
    // Asked us to look, or already live: either way it is out of their
    // hands. Not a step; read by the flow to know it is finished with
    // them.
    sentForReview: boolean;
};

// The ids Today can show. The flow has one more -- the hours, which
// Today keeps folded into "place" -- so a map keyed by what Today draws
// should not have to carry an entry it will never look up.
export type TodayStepId = Exclude<SetupStepId, "hours">;

export type SetupStep = {
    id: SetupStepId;
    // Today asks what is worth doing next; the flow asks what to put on
    // a screen. The hours are their own screen (mockups 192 and 193)
    // and still one line on Today, under the address they belong with.
    onToday?: boolean;
    // In the progress list, where there is room for two words.
    nav: string;
    title: string;
    blurb: string;
    done: boolean;
    // Whether the shop reaches our queue without it.
    //
    // Still true, and worth saying plainly because the offer half of
    // review went in 20270401090000: an offer goes up when the shop
    // presses publish, but a *shop* is still read before customers can
    // find it. queue_business_if_ready() in
    // 20270123090000_the_queue_fills_itself.sql sets review_requested_at
    // the moment a pending shop has a description, a location and
    // hours, and three triggers call it. These flags are that same bar,
    // in the app, and readyForReview() below must keep agreeing with it.
    //
    // The logo does not block, because the page has a real answer
    // without one: a monogram of the business's initials. The step
    // offers "I'll add it later", and a skip the queue then refuses to
    // honour is worse than no skip at all -- a business with no logo to
    // hand, which is most small ones, could not go live at all. The
    // handle, the colour, the bio link, the offer and the poster do not
    // block either: none of them is part of being a listing somebody
    // could use.
    blocksReview: boolean;
    // Whether /business/setup walks them through it.
    //
    // That flow builds the page: the handle, the colour, the logo, the
    // words, the door, and something to come in for. Putting a link in
    // an Instagram bio and printing a poster are things you do once the
    // page exists, and they are done away from the screen -- so they
    // are on Today's checklist and not in the walkthrough. One list
    // either way.
    inSetupFlow: boolean;
};

const steps: {
    id: SetupStepId;
    nav: string;
    title: string;
    blurb: string;
    onToday?: boolean;
    blocksReview: boolean;
    inSetupFlow: boolean;
    done: (state: SetupState) => boolean;
}[] = [
    {
        id: "handle",
        // The address they will put in a bio. It already works, so
        // nothing waits for it, but it is first because it is the one
        // thing here that is hard to change later: a handle that has
        // been in a bio and on a poster cannot quietly become another.
        blocksReview: false,
        inSetupFlow: true,
        nav: "Your link",
        title: "Pick your handle",
        blurb: "This is the link for your Instagram bio. We have made one from your name — keep it or change it now.",
        done: (state) => state.choseHandle,
    },
    {
        id: "colour",
        blocksReview: false,
        inSetupFlow: true,
        nav: "Your colour",
        title: "Pick your colour",
        blurb: "It runs through your page, your offers and your stamp card. You can change it any time.",
        done: (state) => state.choseColour,
    },
    {
        id: "logo",
        blocksReview: false,
        // Not a step of its own in the flow any more: mockup 175 puts
        // the words and the logo on one screen, and that screen is
        // done when the words are in, logo or no logo. It stays a
        // checklist line on the dashboard, where it is still worth
        // doing on its own.
        inSetupFlow: false,
        nav: "Logo",
        title: "Add your logo",
        blurb: "Or we use your initials.",
        done: (state) => state.hasLogo,
    },
    {
        id: "description",
        blocksReview: true,
        inSetupFlow: true,
        nav: "About you",
        title: "Say what you're known for",
        blurb: "A line or two in your own words.",
        done: (state) => state.hasDescription,
    },
    {
        id: "place",
        // One line on Today, two screens in the flow: the address is
        // step 3 (mockups 174 and 182) and the hours step 4 (192 and
        // 193). Today still asks for both together, because a page with
        // an address and no hours is half a listing either way.
        blocksReview: true,
        inSetupFlow: true,
        nav: "Where you are",
        title: "Add your address and hours",
        blurb: "So people can find the door.",
        done: (state) => state.hasAddress && state.hasHours,
    },
    {
        id: "hours",
        blocksReview: true,
        inSetupFlow: true,
        // Not on Today: "place" above covers both there.
        onToday: false,
        nav: "When you're open",
        title: "Add your opening hours",
        blurb: "So nobody turns up to a locked door.",
        done: (state) => state.hasHours,
    },
    {
        id: "bio_link",
        blocksReview: false,
        inSetupFlow: false,
        nav: "Your bio",
        title: "Put your link in your Instagram bio",
        blurb: "Copy it, paste it, done.",
        done: (state) => state.copiedLink,
    },
    {
        id: "offer",
        blocksReview: false,
        inSetupFlow: true,
        nav: "First offer",
        title: "Drop your first offer",
        blurb: "A reason to walk in today.",
        done: (state) => state.hasOffer,
    },
    {
        id: "poster",
        blocksReview: false,
        inSetupFlow: false,
        nav: "Poster",
        title: "Print a poster for your window",
        blurb: "One poster is all you need to start.",
        done: (state) => state.hasPoster,
    },
];

// A shop that has done none of it. Exported because three places need
// a blank slate -- the marketing walkthrough, the "add a business"
// step and the tests -- and each used to keep its own copy, which is
// three things to remember when a step is added.
export const NOTHING_DONE: SetupState = {
    choseHandle: false,
    choseColour: false,
    hasLogo: false,
    hasDescription: false,
    hasAddress: false,
    hasHours: false,
    copiedLink: false,
    hasOffer: false,
    hasPoster: false,
    sentForReview: false,
};

// Today's list, and its ids are Today's: the hours never appear here,
// so anything keyed by what Today draws can say so.
export type TodayStep = SetupStep & { id: TodayStepId };

// Every step there is, Today's and the flow's together. The two lists
// below are both cut from this one, so a step is only ever described
// once.
function allSteps(state: SetupState): SetupStep[] {
    return steps.map(({ done, ...step }) => ({ ...step, done: done(state) }));
}

export function setupSteps(state: SetupState): TodayStep[] {
    return allSteps(state).filter((step): step is TodayStep => step.onToday !== false);
}

// The ones /business/setup walks through. Their order is the mockups'
// (172 to 177 and 192), not the checklist's: the flow asks where you are
// before it asks what you are known for, because somebody filling this
// in on the day they open has the address to hand and the words still
// to find. Today's checklist keeps its own order, which is a different
// question -- what is worth doing next, not what to ask first.
const FLOW_ORDER: SetupStepId[] = ["handle", "colour", "place", "hours", "description", "offer"];

export function setupFlowSteps(state: SetupState): SetupStep[] {
    const inFlow = allSteps(state).filter((step) => step.inSetupFlow);

    return FLOW_ORDER.map((id) => inFlow.find((step) => step.id === id)).filter(
        (step): step is SetupStep => Boolean(step),
    );
}

// The next thing worth doing, which is the one the checklist lights up
// and the only one with a filled button on it.
export function nextStep(list: SetupStep[]) {
    return list.find((step) => !step.done) ?? null;
}

// Everything the page needs before it can be sent, whatever order it was
// done in. The one definition: the flow locks its button on this, and
// the setup emails say what is left using the same answer.
// Everything a page needs before it is a listing somebody could use,
// which is the same bar queue_business_if_ready() holds it to in
// 20270123090000_the_queue_fills_itself.sql. The business is not asked
// to press anything — reaching this is what sends it.
export function readyForReview(state: SetupState) {
    return steps.every((step) => !step.blocksReview || step.done(state));
}

export function setupProgress(list: SetupStep[]) {
    const done = list.filter((step) => step.done).length;

    return { done, total: list.length, percent: Math.round((done / list.length) * 100) };
}

// Where to put someone who hasn't said where they want to be. Finished,
// they are sent on to the dashboard instead, so this can be null.
export function firstUnfinished(list: SetupStep[]) {
    return list.find((step) => !step.done)?.id ?? null;
}

export function setupFinished(list: SetupStep[]) {
    return list.every((step) => step.done);
}

// The page is theirs to vouch for, so the steps before it are named where
// one is missing rather than quietly blocking the button.
export function missingBeforeReview(list: SetupStep[]) {
    return list.filter((step) => step.blocksReview && !step.done);
}

export function stepAt(list: SetupStep[], id: SetupStepId | null | undefined) {
    return list.find((step) => step.id === id) ?? null;
}

export function isSetupStepId(value: string | null | undefined): value is SetupStepId {
    return steps.some((step) => step.id === value);
}
