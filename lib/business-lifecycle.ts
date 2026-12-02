import { BRAND_ACCENT, BRAND_FAINT, BRAND_INK } from "@/lib/brand";
import {
    FOUNDING_MEMBER_LIMIT,
    FOUNDING_TRIAL_DAYS,
    PRO_SUBSCRIPTION_STATUSES,
    TRIAL_DAYS,
    countFoundingMembers,
    plans,
} from "@/lib/billing";
import { brandedEmail, emailCompanyFooter, escapeHtml, sendEmails, type Email } from "@/lib/email";
import { companyDisclosure } from "@/lib/legal";
import { absoluteUrl } from "@/lib/site";
import { releaseClaims } from "@/lib/email-claims";
import { trialCardMissing } from "@/lib/notifications";
import { notifyBusinessManagers } from "@/lib/notify";
import { firstNameOf, greeting } from "@/lib/recipients";
import { readStarterRow, starterToShow } from "@/lib/starter";
import { loadWhatIsPaused, type WhatIsPaused } from "@/lib/what-is-paused";
import { cardLine } from "@/lib/stamp-card-state";
import { createAdminClient } from "@/utils/supabase/admin";

// Emails that guide a new business through setup, on to a free Pro trial
// and through it, in place of an in-person setup visit. The database decides what's due
// (claim_business_lifecycle_emails) and records each send, so running
// this twice never emails anyone twice.

export type LifecycleKind =
    | "welcome"
    | "setup_nudge_1"
    | "setup_nudge_2"
    | "trial_ending"
    | "stamp_card_pitch"
    | "founding_places"
    | "results"
    | "check_in"
    | "win_back_1"
    | "win_back_2";

// Who the personal check-in email comes from.
const FOUNDER = { name: "Harry", title: "Founder, Promotello" };

export type LifecycleDue = {
    business_id: string;
    business_name: string;
    kind: LifecycleKind;
    emails: string[];
    details: {
        has_offer: boolean;
        has_stamp_card: boolean;
        has_poster: boolean;
        // The five the send button is locked behind, and the flag the
        // database works out from them. Older payloads carry none of
        // these: absent means done, so nobody is chased for a thing we
        // cannot see.
        has_logo?: boolean;
        has_description?: boolean;
        has_address?: boolean;
        has_hours?: boolean;
        has_cover: boolean;
        profile_ready?: boolean;
        // Older payloads don't carry it. Absent means sent, so nobody is
        // asked to send a page they already did.
        sent_for_review?: boolean;
        trial_end: string | null;
        // Whether the ending trial has a card behind it. Absent on older
        // payloads, and absent means yes: every trial started before
        // 20270109090000 took a card to begin.
        trial_has_card?: boolean;
        // What we drew in their preview email. Absent for a cold
        // sign-up, and for any payload written before 20270115090000.
        sample_offer?: string | null;
        sample_reward?: string | null;
        sample_stamps?: number | null;
        // Their logo, over every one of these, and what to call each
        // recipient, by address. Both absent on a payload written
        // before 20270117090000.
        logo_url?: string | null;
        owner_names?: Record<string, string | null> | null;
        since: string;
        followers: number;
        stamp_card_members: number;
        claims: number;
        visits: number;
        qr_scans: number;
        views: number;
    };
    // Added here rather than by the database: whether it's on Pro or a
    // trial, and whether it's been approved yet.
    hasPro: boolean;
    approved: boolean;
};

type StepKey =
    | "logo"
    | "description"
    | "address"
    | "hours"
    | "cover"
    | "offer"
    | "stamp_card"
    | "poster";

type Step = { key: StepKey; label: string; why: string; path: string; action: string };

// The same six things the dashboard counts (lib/setup-steps.ts), in
// the order it counts them, and then the two that come after going
// live.
//
// Sending the page was a seventh, and it told a business to press a
// button that no longer exists — the page comes to us on its own once
// it is a listing (20270123090000_the_queue_fills_itself.sql).
//
// They have to be the same list: an email that names a step the
// dashboard has never heard of sends somebody looking for a page that
// isn't there, and a dashboard step no email mentions is one nobody is
// ever chased about.
//
// A stamp card is part of Pro, so it is only a step for a business
// that can actually start one. On Free it is not an unfinished page,
// it is a thing to buy — which has an email of its own to make that
// case ('stamp_card_pitch') rather than being dressed up as setup.
function setupSteps(businessId: string, hasPro: boolean, hasStampCard = false): Step[] {
    const base = `/business/${businessId}`;

    return [
        {
            key: "logo",
            label: "Add your logo",
            why: "Customers recognise you by it — on your page, on your offers and on your stamp card.",
            path: `${base}/logo`,
            action: "Add your logo",
        },
        {
            key: "description",
            label: "Say what you're known for",
            why: "Two or three sentences. It sits under your name wherever people find you.",
            path: `${base}/description`,
            action: "Write a description",
        },
        {
            key: "address",
            label: "Add your address",
            why: "So customers can get directions, and so you turn up when somebody browses your part of town.",
            path: `${base}/address`,
            action: "Add your address",
        },
        {
            key: "hours",
            label: "Add your opening hours",
            why: "Shown on your page, so nobody arrives at a closed door.",
            path: `${base}/hours`,
            action: "Add your hours",
        },
        {
            // Still keyed "cover" so a business that ticked this off
            // does not have it come back. What it asks has changed
            // twice: the cover became the first photo
            // (20270415090000), and then the page stopped having a
            // cover at all. The step is whether they have given us a
            // picture of the place.
            key: "cover",
            label: "Add a photo",
            why: "Somebody deciding whether to walk in wants to see the place first. They sit together on your page, three across.",
            path: `${base}/photos`,
            action: "Add a photo",
        },
        {
            key: "offer",
            label: "Post your first offer",
            why: "An offer gives new customers a reason to visit, and it shows on your page and across the Promotello directory.",
            path: `${base}/offers/new`,
            action: "Create an offer",
        },
        ...(hasPro
            ? [
                {
                    key: "stamp_card" as const,
                    label: "Set up your stamp card",
                    why: "A digital stamp card turns first-time visitors into regulars. Customers join from your page in the directory or by scanning your poster — so people who have never been in can join too — and your staff add a stamp by scanning the customer's phone with your own.",
                    path: `${base}/stamp-card`,
                    action: "Set up a stamp card",
                },
            ]
            : []),
        // A card with nothing pointing at it is the one worth naming:
        // it is what they are paying for, and until a poster opens it
        // the only way in is a directory page they are not yet found on.
        // Otherwise the general poster, which is the same step it was.
        hasPro && hasStampCard
            ? {
                key: "poster" as const,
                label: "Put your stamp card in the window",
                why: "A poster by the counter puts your card straight on a customer's phone while they are standing in front of you. Without one they have to find your page first, which is a longer walk and most people don't take it.",
                path: `${base}/posters/new?for=stamp_card`,
                action: "Get your poster",
            }
            : {
                key: "poster" as const,
                label: "Put up your QR poster",
                why: "A poster in your window or by the counter is how passers-by find your offers. Printing it is the step that counts — a code in your dashboard has never been in a window.",
                path: `${base}/posters`,
                action: "Get your poster",
            },
    ];
}

// "Three things", not "3 things": these are sentences, and the list is
// never long enough to need a numeral.
// Bare numerals for a count that already has its noun in the sentence
// around it: "three more", not "three things more".
function numberInWords(count: number) {
    const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

    return words[count] ?? String(count);
}

function countInWords(count: number) {
    const words = ["No things", "One thing", "Two things", "Three things", "Four things", "Five things"];

    return words[count] ?? `${count} things`;
}

function sentForReview(due: LifecycleDue) {
    return due.details.sent_for_review !== false;
}

// Absent means done: an older payload cannot be chased for something
// it never carried.
function has(flag: boolean | undefined) {
    return flag !== false;
}

function missingSteps(due: LifecycleDue) {
    const done: Record<StepKey, boolean> = {
        logo: has(due.details.has_logo),
        description: has(due.details.has_description),
        address: has(due.details.has_address),
        hours: has(due.details.has_hours),
        cover: due.details.has_cover,
        offer: due.details.has_offer,
        stamp_card: due.details.has_stamp_card,
        poster: due.details.has_poster,
    };

    return setupSteps(due.business_id, due.hasPro, due.details.has_stamp_card).filter(
        (step) => !done[step.key],
    );
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" }).format(new Date(value));
}

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

// How much of a case the numbers make for themselves.
//
// Reciting whatever is above zero is how a business gets told it has
// had "3 page views" and is then asked for a card. A thin list is worse
// than no list: it is a month of evidence that nothing happened, in our
// own words, at the moment somebody is deciding whether to keep paying.
//
// A visit — a voucher used or a stamp added — is the only number that
// proves the thing worked, because somebody walked in. Claims, card
// members and followers are people who decided something, so they are
// interest. Views and scans are neither: they are anonymous by design
// (20261229090000), and nobody ever renewed over a page view.
export function resultsStrength(d: LifecycleDue["details"]) {
    if (d.visits > 0) return "visits" as const;

    if (d.claims > 0 || d.stamp_card_members > 0 || d.followers > 0) return "interest" as const;

    return "nothing" as const;
}

// The interest, for the email that has no visits to talk about.
function interestList(d: LifecycleDue["details"]) {
    return [
        d.stamp_card_members > 0 && plural(d.stamp_card_members, "person is", "people are") + " carrying your stamp card",
        d.followers > 0 && plural(d.followers, "person follows", "people follow") + " you for new offers",
        d.claims > 0 && plural(d.claims, "voucher has", "vouchers have") + " been claimed",
    ].filter(Boolean) as string[];
}

// What it's had through Promotello, e.g. ["3 customer visits", "12 page views"].
function resultsList(d: LifecycleDue["details"]) {
    return [
        d.visits > 0 && plural(d.visits, "customer visit", "customer visits"),
        d.stamp_card_members > 0 && plural(d.stamp_card_members, "stamp card member", "stamp card members"),
        d.followers > 0 && plural(d.followers, "follower", "followers"),
        d.claims > 0 && plural(d.claims, "voucher claimed", "vouchers claimed"),
        d.qr_scans > 0 && plural(d.qr_scans, "poster scan", "poster scans"),
        d.views > 0 && plural(d.views, "page view", "page views"),
    ].filter(Boolean) as string[];
}

// A business that signs up and does nothing reads several of these within
// three weeks, so they say the same three things in different words rather
// than the same sentence four times: how long it's free, that starting
// takes no card, and that it stops by itself unless they decide to keep
// it. Shortening any of them to "free for ${TRIAL_DAYS} days" would drop
// the no-card part, which is the whole of the objection being answered.
//
// These used to say a card was taken at the start, because it was.
// docs/LAUNCH-FUNNEL.md is why it isn't.
// How long the business reading this would actually get, in days. The
// founding trial was written into `founding` alone and the three
// sentences beside it went on saying thirty — so a business that signed
// up and stalled was told both numbers, days apart, by the same
// sequence. placesLeft is already passed in for the scarcity line; it
// decides this too.
export function trialDaysOnOffer(placesLeft: number | null | undefined) {
    return placesLeft === null || placesLeft === undefined || placesLeft > 0
        ? FOUNDING_TRIAL_DAYS
        : TRIAL_DAYS;
}

export function trialTermsFor(placesLeft: number | null | undefined) {
    const days = trialDaysOnOffer(placesLeft);

    return {
        pitch: `Pro is free for ${days} days and starting takes no card. Add one before the end to keep it, or let it stop on its own — either way nothing is charged in the meantime.`,
        founding: `A place is held the moment you start the trial — ${FOUNDING_TRIAL_DAYS} days free, no card to start it, and nothing charged unless you decide at the end to keep it.`,
        adds: `The first ${days} days are free and there's no card to start. Add one before the trial is up to carry on, or do nothing and it stops by itself.`,
        results: `Trying it is free for ${days} days with no card to begin, and it stops by itself unless you add one — so there's nothing to remember to cancel.`,
    };
}

// The token lets someone stop these without signing in, which is what the
// List-Unsubscribe header needs and what the visible link should offer too.
// Without one (an older claim, or a user with no settings row yet) it falls
// back to the preferences page.
function optOutUrl(token?: string) {
    return token ? absoluteUrl(`/unsubscribe/${token}`) : absoluteUrl("/account/notifications");
}

function unsubscribeHeaders(token?: string) {
    if (!token) return undefined;

    const oneClick = absoluteUrl(`/api/unsubscribe/${token}`);

    return {
        "List-Unsubscribe": `<${oneClick}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
}

function tipsFooter(token?: string) {
    return {
        footer: "You're getting this because you run a business on Promotello. We'll only send a few tips while you get started.",
        footerLinks: [{ label: "Turn off setup tips", url: optOutUrl(token) }],
    };
}

// foundingPlacesLeft: founding member places still open, or null if unknown.
export function lifecycleEmail(
    due: LifecycleDue,
    to: string,
    { foundingPlacesLeft = null, unsubscribeToken, paused = null }: {
        foundingPlacesLeft?: number | null;
        unsubscribeToken?: string;
        // What a business on Free is not getting, in its own numbers.
        // Only loaded for the win-backs, which are the only ones that
        // ask for something back.
        paused?: WhatIsPaused | null;
    } = {},
): Email | null {
    const name = due.business_name;
    const dashboard = absoluteUrl(`/business/${due.business_id}`);
    // Their logo over all of these, and this reader's own name where
    // they gave us one — looked up by address, because a business with
    // two owners gets two emails and one name would be wrong on one.
    const mark = { name, logoUrl: due.details.logo_url };
    const hello = greeting(due.details.owner_names?.[to]);
    const missing = missingSteps(due);

    // welcome and trial_ending always send, whatever the setting says (see
    // claim_business_lifecycle_emails). Offering an unsubscribe on those
    // would promise something it cannot honour, so they carry none.
    const optOutToken = due.kind === "welcome" || due.kind === "trial_ending" ? undefined : unsubscribeToken;

    if (due.kind === "welcome") {
        const d = due.details;

        // What we put in their preview email, named rather than
        // described. The dashboard hands the same two things back the
        // moment they claim (components/from-your-email.tsx), and this
        // is the other thing they get on that day — so both read from
        // the same rule, and a half they have already done themselves
        // drops out of both.
        const theirs = starterToShow(
            readStarterRow({
                sample_offer: d.sample_offer,
                sample_reward: d.sample_reward,
                sample_stamps: d.sample_stamps,
            }),
            { hasOffer: d.has_offer, hasStampCard: d.has_stamp_card },
        );

        const waiting = [
            theirs.offer && `your offer, “${theirs.offer}”`,
            theirs.card &&
                `your stamp card (${cardLine(theirs.card.stamps, theirs.card.reward).toLowerCase()})`,
        ].filter(Boolean) as string[];

        // Joined, then capitalised: the pieces are written lowercase so
        // either can be the one that comes first.
        const waitingFor = waiting.join(", and ").replace(/^./, (first) => first.toUpperCase());

        // The first few, named, and the rest left to the checklist: a
        // welcome that lists nine things is a wall rather than a
        // beginning, and the dashboard counts them off anyway.
        const steps = missingSteps(due);
        const first = steps.slice(0, 3);
        const rest = steps.length - first.length;

        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Welcome to Promotello",
            title: `${name} is on Promotello`,
            paragraphs: [
                // Named where we drew them one, described where we
                // didn't. Either way the greeting comes first: leading
                // with the sample reads like a system notice.
                waiting.length > 0
                    ? `${hello}Thanks for signing up. ${waitingFor} ${waiting.length === 1 ? "is" : "are"} waiting on your dashboard. Nothing is live yet, and ${waiting.length === 1 ? "it opens" : "each one opens"} filled in, ready to change or publish.`
                    : `${hello}Thanks for signing up. Your page is started.`,
                `Here is what it needs before customers can find you${rest > 0 ? ", and your dashboard counts off the rest as you go" : ""}:`,
                ...first.map((step, index) => `${index + 1}. ${step.label}. ${step.why}`),
                rest > 0
                    ? `Then ${numberInWords(rest)} more, none of them long: your dashboard keeps the list.`
                    : "Your dashboard keeps the list, and you can work through it at your own pace.",
                ...(due.approved
                    ? []
                    : ["We check every new business before it appears to customers. You can set everything up in the meantime, and we'll email you as soon as you're live."]),
                // The way out for somebody who likes it and has no time.
                // At fifty businesses this costs an afternoon a week and
                // converts better than any feature
                // (docs/LAUNCH-FUNNEL.md).
                "If you'd rather not do it yourself, reply to this email with a photo of your place and your opening hours and we'll finish it for you. You look at it before anybody else does.",
            ],
            action: { label: "Open your dashboard", url: dashboard },
            footer: "You're getting this because you just added your business to Promotello.",
        });

        return { to, subject: `Welcome to Promotello: getting ${name} set up`, html, text, headers: unsubscribeHeaders(optOutToken) };
    }

    if (due.kind === "setup_nudge_1") {
        const next = missing[0];

        if (!next) return null;

        const others = missing.slice(1).map((step) => step.label.toLowerCase());
        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Your next step",
            title: `${next.label} for ${name}`,
            paragraphs: [
                `${hello}${next.why}`,
                others.length > 0
                    ? `After that: ${others.join(" and ")}. Then you're ready for customers.`
                    : "That's the last step, and then you're ready for customers.",
            ],
            action: { label: next.action, url: absoluteUrl(next.path) },
            ...tipsFooter(optOutToken),
        });

        return { to, subject: `${next.label} for ${name}`, html, text, headers: unsubscribeHeaders(optOutToken) };
    }

    // A business only gets the second nudge if nothing has changed since the
    // first, so leading with the same step would repeat that email word for
    // word, down to the subject line. This one counts what's left instead.
    if (due.kind === "setup_nudge_2") {
        const next = missing[0];

        if (!next) return null;

        const remaining = missing.map((step) => step.label.toLowerCase());
        const counted = countInWords(remaining.length);
        // Not yet a listing, so it has not come to us. There is nothing
        // to press — what is missing is the work, and naming it is the
        // whole job of this email.
        const unsent = !sentForReview(due);
        const title = unsent
            ? `${name} isn't live yet`
            : `${counted} left before customers can find ${name}`;
        const list = remaining.length === 2
            ? remaining.join(" and ")
            : `${remaining.slice(0, -1).join(", ")} and ${remaining[remaining.length - 1]}`;

        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Still to do",
            title,
            paragraphs: [
                unsent
                    ? `${hello}Nothing on your page is public yet. It goes live on its own once it has a description, an address and your opening hours — there is a little to finish first: ${list}.`
                    : remaining.length === 1
                        ? `Your page is set up apart from one thing: ${remaining[0]}.`
                        : `Your page is set up, but it stays quiet until the rest is done: ${list}.`,
                "Each one takes a few minutes, and you can stop after any of them. Your offers go up the moment you publish them.",
            ],
            action: { label: next.action, url: absoluteUrl(next.path) },
            ...tipsFooter(optOutToken),
        });

        return { to, subject: title, html, text, headers: unsubscribeHeaders(optOutToken) };
    }

    if (due.kind === "win_back_1" || due.kind === "win_back_2") {
        const holders = paused?.cardHolders ?? 0;
        const offers = paused?.pausedOffers ?? 0;
        const followers = paused?.followers ?? 0;
        const second = due.kind === "win_back_2";

        // Their own numbers or nothing. A win-back built on "you're
        // missing out" with no figure behind it is the email everybody
        // deletes, and the strongest fact we have is the one we can
        // count: people are holding a card this business cannot add to.
        // What is actually paused. The card holders are not in this
        // list: their card still works and people can still join it, so
        // counting them as a loss would be a lie the business could
        // check in about ten seconds.
        const standing: string[] = [];

        if (offers > 0) {
            standing.push(offers === 1 ? "one offer is off the directory" : `${offers} offers are off the directory`);
        }

        if (followers > 0) {
            standing.push(
                followers === 1
                    ? "one follower hears nothing when you post a new one"
                    : `${followers} followers hear nothing when you post a new one`,
            );
        }

        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Your plan",
            title: holders > 0
                ? `${holders === 1 ? "Somebody is" : `${holders} people are`} still collecting stamps at ${name}`
                : second
                    ? `${name} is still on Free`
                    : `What ${name} is missing on Free`,
            paragraphs: [
                standing.length > 0
                    ? `${hello}Since your plan ended, ${standing.join(", and ")}.`
                    : `${hello}Your page is still up and still free, and it will stay that way for as long as you like. This is the part Free doesn't do.`,
                holders > 0
                    ? "They keep every stamp and your staff keep adding to them — that never stops. What Free stops is anybody new joining, so the card you built is now a closed group that can only get smaller."
                    : "On Free you get your page and one live offer. Pro is every offer on the directory, a poster for each spot, a stamp card that brings people back, and your followers emailed whenever you post something new.",
                second
                    ? "If it isn't for you, that's genuinely fine — your page stays up either way and this is the last we'll say about it."
                    : "Everything that was paused comes back exactly as it was, the moment you're back on Pro. Nothing has been deleted.",
            ],
            action: { label: "See the plans", url: absoluteUrl(`/business/${due.business_id}/billing`) },
            ...tipsFooter(optOutToken),
        });

        return {
            to,
            subject: holders > 0
                ? `${holders === 1 ? "Somebody is" : `${holders} people are`} still collecting stamps at ${name}`
                : `${name} is on Free — here's what that's costing`,
            html,
            text,
            headers: unsubscribeHeaders(optOutToken),
        };
    }

    if (due.kind === "trial_ending" && due.details.trial_end) {
        const d = due.details;
        const trialEnd = formatDate(due.details.trial_end);
        const results = resultsList(d);

        // A trial started without a card ends by stopping, not by
        // charging, so this is two different emails. Older payloads
        // carry no flag and every one of those trials took a card.
        const hasCard = d.trial_has_card !== false;

        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Your free trial",
            title: hasCard
                ? `Your trial ends on ${trialEnd}`
                : `${name} goes back to Free on ${trialEnd}`,
            paragraphs: [
                // The same rule as the results email, and it matters
                // more here: this is the last thing somebody reads
                // before deciding, and a thin list of page views is an
                // argument for letting it lapse.
                resultsStrength(d) === "visits"
                    ? `Since ${formatDate(d.since)}, ${name} has had ${results.join(", ")} through Promotello.`
                    : resultsStrength(d) === "interest"
                        ? `${interestList(d).join(", and ")} since ${formatDate(d.since)}. Nobody has been in and used one yet — the next stamp or voucher is the one that starts it.`
                        : `${name} hasn't had customers through Promotello yet. ${missing.length > 0 ? `${missing[0].label} to get started: ${missing[0].why}` : "Mention your stamp card when you serve somebody — that is where the first sign-ups come from."}`,
                hasCard
                    ? "Your plan carries on automatically when the trial ends, so you don't need to do anything. You can change or cancel your plan in Billing before then."
                    : "You started this without a card, so nothing is charged and nothing will be: it simply stops on that date unless you add one.",
                ...(hasCard
                    ? []
                    : ["On Free your page stays up and your stamp card keeps working for everyone already on it — but you can't start another card, offers past the first come off the directory, and your followers stop hearing about new ones."]),
            ],
            action: {
                label: hasCard ? "Review your plan" : "Add a card and keep it",
                url: absoluteUrl(`/business/${due.business_id}/billing`),
            },
            footer: "You're getting this because your business is on a Promotello free trial.",
        });

        return {
            to,
            subject: hasCard
                ? `Your Promotello trial ends on ${trialEnd}`
                : `Keep ${name} on Pro — your trial ends on ${trialEnd}`,
            html,
            text,
            headers: unsubscribeHeaders(optOutToken),
        };
    }

    const billing = absoluteUrl(`/business/${due.business_id}/billing`);
    const terms = trialTermsFor(foundingPlacesLeft);
    const tryPro = { label: `Try Pro free for ${trialDaysOnOffer(foundingPlacesLeft)} days`, url: billing };

    if (due.kind === "stamp_card_pitch") {
        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Stamp cards",
            title: `Turn ${name}'s first-time visitors into regulars`,
            paragraphs: [
                "Paper stamp cards get lost, forgotten and put through the wash. A Promotello stamp card lives on your customers' phones, so they always have it with them.",
                "You choose the reward, like a free coffee after nine stamps. Customers join from your page in the Promotello directory or by scanning your poster — so somebody who has never been in can join before their first visit — and your staff add a stamp by scanning the customer's phone with your own. When the card is full they show it to you and you hand the reward over.",
                `Stamp cards are part of Pro, ${plans.pro_monthly.price} a month. ${terms.pitch}`,
            ],
            action: tryPro,
            ...tipsFooter(optOutToken),
        });

        return { to, subject: `A stamp card for ${name}, free for ${trialDaysOnOffer(foundingPlacesLeft)} days`, html, text, headers: unsubscribeHeaders(optOutToken) };
    }

    if (due.kind === "founding_places") {
        const proAdds = `Pro adds a digital stamp card, as many live offers as you like, Google review requests after each visit, and an email to your followers whenever a new offer of yours goes live. It's ${plans.pro_monthly.price} a month.`;
        const proAddsWithoutPrice = proAdds.replace(` It's ${plans.pro_monthly.price} a month.`, "");
        const founding = plans.pro_founding_monthly.price;

        const { html, text } = foundingPlacesLeft && foundingPlacesLeft > 0
            ? brandedEmail({
                business: mark,
                eyebrow: "Founding members",
                title: `Lock in ${founding} a month for ${name}, for life`,
                paragraphs: [
                    `The first ${FOUNDING_MEMBER_LIMIT} businesses on Pro pay ${founding} a month for as long as they stay, instead of ${plans.pro_monthly.price}. ${foundingPlacesLeft === 1 ? "There's 1 place left." : `There are ${foundingPlacesLeft} places left.`}`,
                    proAddsWithoutPrice,
                    terms.founding,
                ],
                    action: { label: "Claim a founding place", url: billing },
                ...tipsFooter(optOutToken),
            })
            : brandedEmail({
                business: mark,
                eyebrow: "Promotello Pro",
                title: `What Pro adds for ${name}`,
                paragraphs: [proAdds, terms.adds],
                    action: tryPro,
                ...tipsFooter(optOutToken),
            });

        return {
            to,
            subject: foundingPlacesLeft && foundingPlacesLeft > 0
                ? `${founding} a month for life: founding member places for ${name}`
                : `What Pro adds for ${name}`,
            html,
            text,
            headers: unsubscribeHeaders(optOutToken),
        };
    }

    if (due.kind === "results") {
        const d = due.details;
        const strength = resultsStrength(d);

        // Somebody walked in. That is the whole case, so lead with it.
        if (strength === "visits") {
            const { html, text } = brandedEmail({
                business: mark,
                eyebrow: "Your first two weeks",
                title: `How ${name} is doing on Promotello`,
                paragraphs: [
                    `Since ${formatDate(d.since)}, ${name} has had ${resultsList(d).join(", ")} through Promotello.`,
                    `Pro helps bring those customers back: they join your stamp card and return for their next stamp, and your followers hear about every new offer. It's ${plans.pro_monthly.price} a month.`,
                    terms.results,
                ],
                action: tryPro,
                ...tipsFooter(optOutToken),
            });

            return { to, subject: `${name}'s first two weeks on Promotello`, html, text, headers: unsubscribeHeaders(optOutToken) };
        }

        // People have decided something — joined the card, followed,
        // claimed — but nobody has been in yet. That is a real thing to
        // say, and it is nearly a customer rather than nearly nothing.
        if (strength === "interest") {
            const interest = interestList(d);

            const { html, text } = brandedEmail({
                business: mark,
                eyebrow: "Your first two weeks",
                title: `People are finding ${name}`,
                paragraphs: [
                    `${interest.join(", and ")} — all since ${formatDate(d.since)}. Nobody has been in and used one yet, which is the next thing to change.`,
                    d.claims > 0
                        ? "A claimed voucher is somebody who meant to come. Mentioning the offer when you serve people, and keeping your poster where they wait, is usually what turns the last few into a visit."
                        : "The quickest nudge is a reason to come in this week: an offer with an end date on it, mentioned when you serve somebody and on the poster by your counter.",
                ],
                action: d.has_offer
                    ? { label: "Open your dashboard", url: dashboard }
                    : { label: "Create an offer", url: absoluteUrl(`/business/${due.business_id}/offers/new`) },
                ...tipsFooter(optOutToken),
            });

            return { to, subject: `People are finding ${name}`, html, text, headers: unsubscribeHeaders(optOutToken) };
        }

        const { html, text } = brandedEmail({
            business: mark,
            eyebrow: "Your first customers",
            title: `Getting ${name}'s first customers`,
            paragraphs: [
                "No customers have come through Promotello yet, which is normal in the first couple of weeks.",
                d.has_poster
                    ? "The quickest way to change that is to mention your offer when you serve somebody, and keep your QR poster where people wait or pay, so they can scan it there and then."
                    : "The quickest way to change that is your QR poster, printed and up. Put it in your window or by the counter, so customers can scan your offer while they're there.",
            ],
            action: d.has_poster
                ? { label: "Open your dashboard", url: dashboard }
                : { label: "Get your poster", url: absoluteUrl(`/business/${due.business_id}/posters`) },
            ...tipsFooter(optOutToken),
        });

        return { to, subject: `Getting ${name}'s first customers`, html, text, headers: unsubscribeHeaders(optOutToken) };
    }

    if (due.kind === "check_in") {
        return personalEmail({
            unsubscribeToken: optOutToken,
            to,
            subject: "Anything I can help with?",
            paragraphs: [
                // The one email here written as a person rather than as
                // a company, so it is the one a bare "Hi," costs most.
                `Hi${firstNameOf(due.details.owner_names?.[to]) ? ` ${firstNameOf(due.details.owner_names?.[to])}` : ""},`,
                `I'm ${FOUNDER.name}, and I started Promotello. I noticed ${name} isn't quite set up yet, so I wanted to check in.`,
                "Is anything getting in the way? If something's confusing, or Promotello isn't right for you, I'd really like to know. Just reply to this email, I read every one.",
                `If you'd like to pick up where you left off, your dashboard shows what's left: ${dashboard}`,
            ],
        });
    }

    return null;
}

// A plain note from a person rather than a branded email, for the
// check-in. Replies go to the usual reply-to inbox.
function personalEmail({ to, subject, paragraphs, unsubscribeToken }: { to: string; subject: string; paragraphs: string[]; unsubscribeToken?: string }): Email {
    const e = escapeHtml;
    const signature = [FOUNDER.name, FOUNDER.title];
    const settings = optOutUrl(unsubscribeToken);
    const linked = (text: string) => e(text).replace(/(https:\/\/[^\s]+)/g, `<a href="$1" style="color:${BRAND_ACCENT}">$1</a>`);

    const html = `<!doctype html>
<html><body style="margin:0;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${BRAND_INK};font-size:15px;line-height:1.6">
<div style="max-width:520px">
${paragraphs.map((text) => `<p style="margin:0 0 14px">${linked(text)}</p>`).join("\n")}
<p style="margin:0 0 14px">${signature.map(e).join("<br>")}</p>
<p style="margin:24px 0 0;font-size:12px;color:${BRAND_FAINT}">You're getting this because you run a business on Promotello. <a href="${e(settings)}" style="color:${BRAND_FAINT}">Turn off setup tips</a></p>
</div>
${emailCompanyFooter()}
</body></html>`;

    const text = [
        ...paragraphs.flatMap((p) => [p, ""]),
        ...signature,
        "",
        `You're getting this because you run a business on Promotello. Turn off setup tips: ${settings}`,
        "",
        companyDisclosure(),
    ].join("\n");

    return { to, subject, html, text, senderName: FOUNDER.name, headers: unsubscribeHeaders(unsubscribeToken) };
}

async function withPlanAndApproval(claimed: Omit<LifecycleDue, "hasPro" | "approved">[]): Promise<LifecycleDue[]> {
    if (claimed.length === 0) return [];

    const ids = [...new Set(claimed.map((item) => item.business_id))];
    const admin = createAdminClient();
    const [{ data: subscriptions }, { data: businesses }] = await Promise.all([
        admin.from("subscriptions").select("business_id").in("business_id", ids).in("status", PRO_SUBSCRIPTION_STATUSES),
        admin.from("businesses").select("id, approval_status").in("id", ids),
    ]);
    const pro = new Set((subscriptions ?? []).map((row) => row.business_id));
    const approved = new Set((businesses ?? []).filter((row) => row.approval_status === "approved").map((row) => row.id));

    return claimed.map((item) => ({ ...item, hasPro: pro.has(item.business_id), approved: approved.has(item.business_id) }));
}

// Opt-out tokens for a set of addresses, keyed by address. A failure here
// must not stop the emails: they still carry the preferences-page link, so
// the worst case is an opt-out that asks for a login.
async function unsubscribeTokensFor(addresses: string[]) {
    const unique = [...new Set(addresses)];

    if (unique.length === 0) return new Map<string, string>();

    const { data, error } = await createAdminClient().rpc("business_tips_tokens", { target_emails: unique });

    if (error) {
        console.error("Lifecycle emails: could not load unsubscribe tokens", error);
        return new Map<string, string>();
    }

    const rows = (data ?? []) as { email: string; token: string }[];

    return new Map(rows.map((row) => [row.email, row.token]));
}

// Sends whatever is due: every business from the daily job, or one
// business straight after it signs up.
export async function sendLifecycleEmails(onlyBusiness?: string) {
    const { data, error } = await createAdminClient().rpc("claim_business_lifecycle_emails", {
        only_business: onlyBusiness ?? null,
    });

    if (error) {
        console.error("Lifecycle emails: failed to claim", error);
        return { due: 0, sent: 0 };
    }

    const claimed = (data ?? []) as Omit<LifecycleDue, "hasPro" | "approved">[];
    const due = await withPlanAndApproval(claimed);
    const foundingPlacesLeft = due.some((item) => item.kind === "founding_places")
        ? await countFoundingMembers().then((taken) => FOUNDING_MEMBER_LIMIT - taken).catch(() => null)
        : null;
    // One opt-out token per recipient, created on demand, so the header and
    // the footer link both work without anyone signing in.
    const tokens = await unsubscribeTokensFor(due.flatMap((item) => item.emails));

    // Only the win-backs ask a business to come back, and only they
    // need its own numbers to do it with.
    const paused = new Map<string, WhatIsPaused>();

    for (const item of due) {
        if (item.kind !== "win_back_1" && item.kind !== "win_back_2") continue;

        paused.set(item.business_id, await loadWhatIsPaused(createAdminClient(), item.business_id));
    }

    const emails = due.flatMap((item) =>
        item.emails
            .map((to) =>
                lifecycleEmail(item, to, {
                    foundingPlacesLeft,
                    unsubscribeToken: tokens.get(to),
                    paused: paused.get(item.business_id) ?? null,
                }),
            )
            .filter((email): email is Email => email !== null),
    );
    const { sent, failedTo } = await sendEmails(emails);

    // The same warning in the app. A trial without a card is the one
    // lifecycle message that asks for something back, and the person who
    // runs the dashboard is not always the person on the mailing list —
    // or the email may simply be sitting unread. Its own dedupe key, so
    // a retry of the batch cannot say it twice, and it never fails the
    // send: a notification is a courtesy on top of the email.
    for (const item of due) {
        if (item.kind !== "trial_ending") continue;
        if (item.details.trial_has_card !== false) continue;
        if (!item.details.trial_end) continue;

        await notifyBusinessManagers(
            item.business_id,
            trialCardMissing({
                businessId: item.business_id,
                businessName: item.business_name,
                ends: formatDate(item.details.trial_end),
            }),
        ).catch((error) => console.error("Lifecycle emails: trial card notice failed", error));
    }

    if (failedTo.length > 0) {
        const lost = new Set(failedTo);
        const stuck = due.filter((item) => item.emails.some((to) => lost.has(to)));

        for (const item of stuck) {
            await releaseClaims("Lifecycle emails", () =>
                createAdminClient()
                    .from("business_lifecycle_sends")
                    .delete()
                    .eq("business_id", item.business_id)
                    .eq("kind", item.kind),
            );
        }
    }

    return { due: due.length, sent };
}

// Straight after a business starts its free trial (from the Stripe
// webhook): what it's unlocked and the first thing to set up.
export function trialStartedEmail(
    business: { id: string; name: string },
    { tier, trialEnd, hasStampCard, hasCard = true }: {
        tier: "pro" | "growth";
        trialEnd: string;
        hasStampCard: boolean;
        // Started without one, which is the usual way now. "Cancel any
        // time" is the wrong thing to tell somebody who has nothing to
        // cancel — it invents a job for them and implies a charge.
        hasCard?: boolean;
    },
    to: string,
): Email {
    const plan = tier === "growth" ? "Growth" : "Pro";
    const base = `/business/${business.id}`;
    const unlocked = [
        "Unlocked: a digital stamp card, as many live offers as you like, Google review requests after each visit, and an email to your followers whenever a new offer of yours goes live.",
        ...(tier === "growth"
            ? ["With Growth you also get welcome, birthday and win-back emails that run themselves, quiet-hours offers and a monthly value report."]
            : []),
    ];

    const { html, text } = brandedEmail({
        eyebrow: "Your free trial",
        title: `${business.name} is on ${plan}`,
        paragraphs: [
            hasCard
                ? `Your ${plan} trial runs until ${formatDate(trialEnd)}. You won't be charged before then, and you can cancel any time from Billing.`
                : `Your ${plan} trial runs until ${formatDate(trialEnd)}. There's no card on it and nothing to cancel: on that date it stops unless you decide to keep it.`,
            ...unlocked,
            hasStampCard
                ? "Your stamp card is ready. Put your QR poster by the counter so customers can join, and add a stamp each visit by scanning their phone with yours."
                : "Start with your stamp card: choose a reward, like a free coffee after nine, then put your QR poster by the counter so customers can join.",
        ],
        action: hasStampCard
            ? { label: "Get your poster", url: absoluteUrl(`${base}/posters`) }
            : { label: "Set up your stamp card", url: absoluteUrl(`${base}/stamp-card`) },
        footer: `You're getting this because ${business.name} started a Promotello free trial.`,
    });

    return { to, subject: `Your ${plan} trial has started`, html, text };
}

export async function sendTrialStartedEmail(stripeSubscriptionId: string) {
    const admin = createAdminClient();
    const { data: subscription } = await admin
        .from("subscriptions")
        .select("status, tier, trial_end, has_payment_method, businesses ( id, name )")
        .eq("stripe_subscription_id", stripeSubscriptionId)
        .maybeSingle();

    const business = Array.isArray(subscription?.businesses) ? subscription.businesses[0] : subscription?.businesses;

    if (!subscription || !business || subscription.status !== "trialing" || !subscription.trial_end) {
        return { sent: 0 };
    }

    const [{ data: emails }, { count: stampCardPrograms }] = await Promise.all([
        admin.rpc("business_manager_emails", { requested_business_id: business.id }),
        // Open to new members, not merely switched on. The line this
        // sets says "put your QR poster by the counter so customers can
        // join", and a card the business has closed behind a newer one
        // takes nobody (20270225090000_two_ways_a_card_stops.sql). A
        // business whose only card is closed wants the other branch,
        // which is the one that tells them to start a card.
        admin
            .from("stamp_card_programs")
            .select("id", { count: "exact", head: true })
            .eq("business_id", business.id)
            .eq("is_active", true)
            .is("closed_at", null),
    ]);
    const details = {
        tier: subscription.tier === "growth" ? "growth" as const : "pro" as const,
        trialEnd: subscription.trial_end,
        hasStampCard: (stampCardPrograms ?? 0) > 0,
        hasCard: subscription.has_payment_method !== false,
    };

    return sendEmails(((emails ?? []) as string[]).map((to) => trialStartedEmail(business, details, to)));
}

// A day after someone signs up as a business without adding one (see
// claim_business_signup_reminders). Sent once.
export function businessSignupReminderEmail({ to, fullName }: { to: string; fullName: string | null }): Email {
    const firstName = fullName?.trim().split(/\s+/)[0] || null;
    const { html, text } = brandedEmail({
        eyebrow: "Finish setting up",
        title: firstName ? `${firstName}, your business is one step away` : "Your business is one step away",
        paragraphs: [
            "You've created your Promotello account, but haven't added your business yet. It takes a couple of minutes: your business name, what you do and where you are.",
            "Then you can post your first offer, get a QR poster for your counter and start bringing in new customers. The Free plan costs nothing, for as long as you like.",
            `If you'd like a hand, just reply to this email.`,
        ],
        action: { label: "Add my business", url: absoluteUrl("/business/setup/new") },
        footer: "You're getting this because you signed up for a Promotello business account. This is the only reminder we'll send.",
    });

    return { to, subject: "Add your business to Promotello", html, text };
}

export async function sendBusinessSignupReminders() {
    const { data, error } = await createAdminClient().rpc("claim_business_signup_reminders");

    if (error) {
        throw error;
    }

    const due = (data ?? []) as { user_id: string; email: string; full_name: string | null }[];
    const result = await sendEmails(due.map((row) => businessSignupReminderEmail({ to: row.email, fullName: row.full_name })));

    if (result.failedTo.length > 0) {
        const lost = new Set(result.failedTo);
        const ids = due.filter((row) => lost.has(row.email)).map((row) => row.user_id);

        await releaseClaims("Signup reminders", () =>
            createAdminClient().from("business_signup_reminders").delete().in("user_id", ids),
        );
    }

    return result;
}
