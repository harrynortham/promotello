import type { Placeholder } from "@/lib/automation-message";
import { brandedEmail, sendEmails, type Email } from "@/lib/email";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/utils/supabase/admin";
import { voucherIssued } from "@/lib/notifications";
import { notifyUsers } from "@/lib/notify";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export type AutomationKind =
    | "card_welcome"
    | "nearly_there"
    | "reward_ready"
    | "winback"
    | "new_offer"
    | "welcome"
    | "birthday"
    | "brought_a_friend";

// What each one is, beyond its words.
//
// reward: it issues a voucher, so it has reward settings and a used
// count. The three stamp card messages do not -- the card is the
// thing they are about.
//
// service: it is about something the customer already has, so it goes
// to everyone with an address, guest cards included, and is never
// held back by the one-a-day rule. A nudge is the opposite: consent
// first, unsubscribe always, one a day.
//
// card: it is about a stamp card, so there has to be one.
export type RewardAutomationKind = "welcome" | "birthday" | "winback" | "brought_a_friend";

export type AutomationShape = {
    title: string;
    // The line under the title: when it sends.
    when: string;
    description: string;
    defaultMessage: string;
    defaultReward: string | null;
    plan: "pro" | "growth";
    reward: boolean;
    service: boolean;
    card: boolean;
    defaultOn: boolean;
};

// Which plan each one belongs to. Three of them run without anybody at
// the business thinking about it, which is Growth's rule. Bring a
// friend is not that: it only ever fires because a customer did
// something, and what it buys is a new customer through the door, which
// is Pro's.
// In the order the page shows them (docs/restyle/mockups/70).
export const automationDetails: Record<AutomationKind, AutomationShape> = {
    card_welcome: {
        title: "Welcome",
        when: "When someone starts your stamp card",
        description:
            "The first thing they get after joining: what the card is for and how far along they are.",
        defaultMessage:
            "Welcome to {business}. Show it when you pay for your first stamp. {stamps left} more and the next one's on the house.",
        defaultReward: null,
        plan: "pro",
        reward: false,
        // About the card they just started, so it goes to everyone
        // holding one, guest cards included.
        service: true,
        card: true,
        defaultOn: true,
    },
    nearly_there: {
        title: "Nearly there",
        when: "When they're one stamp from a reward",
        description: "A nudge when the next visit is the one that pays off.",
        defaultMessage: "One more stamp to go. Next up: {reward}. See you soon?",
        defaultReward: null,
        plan: "growth",
        reward: false,
        // This one is us asking them to come in, so it waits for a yes.
        service: false,
        card: true,
        defaultOn: false,
    },
    reward_ready: {
        title: "Reward ready",
        when: "When their card is full",
        description: "They have earned it; this is the telling. Nothing to hand over -- the card is the reward.",
        defaultMessage: "Your card's full. {reward} is waiting when you pay.",
        defaultReward: null,
        plan: "pro",
        reward: false,
        service: true,
        card: true,
        defaultOn: true,
    },
    winback: {
        title: "We miss you",
        when: "When they haven't been in for a while",
        description: "Customers who haven't visited for a while get a nudge to come back.",
        defaultMessage: "It's been a while. Pop in this week and we'll add an extra stamp.",
        defaultReward: "A free coffee when you pop back in",
        plan: "growth",
        reward: true,
        service: false,
        card: false,
        defaultOn: false,
    },
    new_offer: {
        title: "New offer",
        when: "When you drop an offer, to people who follow you",
        description: "Your followers hear about it the day it goes live.",
        defaultMessage: "New at {business}: {offer}. Grab it while it's on.",
        defaultReward: null,
        plan: "pro",
        reward: false,
        service: false,
        card: false,
        // On already, and has been since before it was a card on this
        // page. The migration writes the rows rather than letting a
        // default turn it off for everybody.
        defaultOn: true,
    },
    welcome: {
        title: "Welcome new followers",
        when: "When someone follows you",
        description: "When someone follows you, they get a thank-you reward to bring them in.",
        defaultMessage: "Thanks for following {business}. To get you started: {reward}.",
        defaultReward: "10% off your first visit",
        plan: "growth",
        reward: true,
        service: false,
        card: false,
        defaultOn: false,
    },
    birthday: {
        title: "Birthday treat",
        when: "On their birthday",
        description: "Followers who've added their birthday get a treat from you on the day.",
        defaultMessage: "Happy birthday from {business}. On us today: {reward}.",
        defaultReward: "A free slice of cake on us",
        plan: "growth",
        reward: true,
        service: false,
        card: false,
        defaultOn: false,
    },

    // The one that pays out on somebody else's visit. Said plainly,
    // because a business reading this is deciding whether to give away
    // a coffee and needs to know what it buys: nothing is issued until
    // the friend has actually been in and staff have scanned them.
    brought_a_friend: {
        title: "Bring a friend",
        when: "When somebody they brought has been in",
        description:
            "A customer who brings somebody new gets a reward, once that friend has been in and you've scanned them.",
        defaultMessage: "Thanks for bringing a friend to {business}. For you: {reward}.",
        defaultReward: "A free coffee, on us",
        plan: "pro",
        reward: true,
        service: false,
        card: false,
        defaultOn: false,
    },
};

export type IssuedVoucher = {
    voucher_id: string;
    kind: RewardAutomationKind;
    reward: string;
    code: string;
    expires_at: string;
    business_id: string;
    business_name: string;
    email: string;
    first_name: string | null;
    unsubscribe_token: string;
    terms: string | null;
    image_url: string | null;
    // Looked up beside the vouchers rather than returned by the RPC:
    // adding a column there means dropping and recreating a security
    // definer function, which is worth avoiding for a logo.
    business_logo_url?: string | null;
};

// No exclamation marks, the same as every other message we send
// (lib/notifications.ts). These three were the only ones in lib, and a
// welcome or a birthday is warm because of what it carries — a reward
// with their name on it — not because of the punctuation.
const copy: Record<RewardAutomationKind, (v: IssuedVoucher) => { subject: string; title: string; intro: string }> = {
    welcome: (v) => ({
        subject: `Thanks for following ${v.business_name}`,
        title: `Welcome${v.first_name ? `, ${v.first_name}` : ""}`,
        intro: `Thanks for following ${v.business_name}. Here's a little something to say hello.`,
    }),
    birthday: (v) => ({
        subject: `Happy birthday from ${v.business_name}`,
        title: `Happy birthday${v.first_name ? `, ${v.first_name}` : ""}`,
        intro: `Everyone at ${v.business_name} hopes you have a lovely day. Here's a treat from us.`,
    }),
    winback: (v) => ({
        subject: `We've missed you at ${v.business_name}`,
        title: "It's been a while",
        intro: `We haven't seen you at ${v.business_name} for a bit, so here's a reason to pop back in.`,
    }),
    // Said as a thank you rather than as a payout. They did somebody a
    // favour and told a friend about a shop; this is the shop noticing.
    brought_a_friend: (v) => ({
        subject: `Thanks for bringing a friend to ${v.business_name}`,
        title: `Thanks${v.first_name ? `, ${v.first_name}` : ""}`,
        intro: `Your friend came in to ${v.business_name}, so here's something from us for sending them.`,
    }),
};

export function automationEmail(voucher: IssuedVoucher): Email {
    const { subject, title, intro } = copy[voucher.kind](voucher);
    const until = new Date(voucher.expires_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        timeZone: DEFAULT_TIME_ZONE,
    });
    const unsubscribeUrl = absoluteUrl(`/unsubscribe/${voucher.unsubscribe_token}`);

    const { html, text } = brandedEmail({
        // Whose gift this is, above everything: the reader followed them,
        // not us. emailBusinessRow() stands initials in where there is no
        // logo, so this is safe for a business that never uploaded one.
        business: { name: voucher.business_name, logoUrl: voucher.business_logo_url },
        title,
        paragraphs: [intro, `Your reward: ${voucher.reward}.`, `Use it by ${until}.`],
        // Their own photograph, where an offer email shows the offer's.
        // It decorates: the email reads the same with images turned off.
        ...(voucher.image_url
            ? { picture: { url: voucher.image_url, alt: voucher.reward } }
            : {}),
        // Quieter than a paragraph, because terms are read when a
        // question comes up at the counter rather than straight through.
        ...(voucher.terms ? { details: [{ label: "Terms", text: voucher.terms }] } : {}),
        // The same card the offer page shows, and the same card the
        // voucher for a claimed offer arrives in: one thing to hold up at
        // the till, whichever way the voucher was earned.
        voucher: { code: voucher.code, qrUrl: absoluteUrl(`/redeem/${voucher.code}/qr`) },
        // The reward itself, not the pile of every voucher they hold. My
        // vouchers is the back link on the page this opens.
        action: {
            label: "Open this reward",
            url: absoluteUrl(`/dashboard/offers/${voucher.voucher_id}`),
        },
        footer: `You're getting this because you follow ${voucher.business_name} on Promotello.`,
        footerLinks: [
            { label: `Unsubscribe from ${voucher.business_name}`, url: unsubscribeUrl },
            { label: "Email settings", url: absoluteUrl("/account/emails") },
        ],
    });

    return {
        to: voucher.email,
        subject,
        html,
        text,
        senderName: voucher.business_name,
        headers: {
            "List-Unsubscribe": `<${absoluteUrl(`/api/unsubscribe/${voucher.unsubscribe_token}`)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
    };
}

// The logo for the row at the top of the email. One query for every
// business in the batch rather than a lookup each, and a failure here
// costs initials rather than the email.
async function attachLogos(vouchers: IssuedVoucher[]) {
    if (vouchers.length === 0) return;

    const { data, error } = await createAdminClient()
        .from("businesses")
        .select("id, logo_url")
        .in("id", [...new Set(vouchers.map((voucher) => voucher.business_id))]);

    if (error) {
        console.error("Automations: could not read business logos", error);
        return;
    }

    const logos = new Map((data ?? []).map((row) => [row.id, row.logo_url]));

    for (const voucher of vouchers) {
        voucher.business_logo_url = logos.get(voucher.business_id) ?? null;
    }
}

async function notifyAboutVouchers(vouchers: IssuedVoucher[]) {
    if (vouchers.length === 0) return;

    const { data: rows } = await createAdminClient()
        .from("reward_vouchers")
        .select("id, user_id")
        .in("id", vouchers.map((voucher) => voucher.voucher_id));

    const owner = new Map((rows ?? []).map((row) => [row.id, row.user_id]));

    for (const voucher of vouchers) {
        const userId = owner.get(voucher.voucher_id);

        if (!userId) continue;

        await notifyUsers(
            [userId],
            voucherIssued({
                id: voucher.voucher_id,
                reward: voucher.reward,
                businessName: voucher.business_name,
            }),
        );
    }
}

// Issues any due automation vouchers and emails them. With a business and
// user, only that follower's welcome is checked (right after following);
// with nothing, every automation runs (the daily job).
export async function runAutomations(scope?: { businessId: string; userId: string }) {
    const { data, error } = await createAdminClient().rpc("issue_automation_vouchers", {
        requested_business_id: scope?.businessId ?? null,
        requested_user_id: scope?.userId ?? null,
    });

    if (error) {
        console.error("Automations: failed to issue vouchers", error);
        return { issued: 0, sent: 0 };
    }

    const vouchers = (data ?? []) as IssuedVoucher[];

    // Bring a friend, on the daily run only. A scoped run is one person
    // who has just done one thing — followed a business — and a friend
    // reward is not about them. It is also the only automation whose
    // trigger is somebody else's visit, so there is no event to hang it
    // on and nothing is lost by waiting a day.
    if (!scope) {
        const { data: friends, error: friendError } = await createAdminClient().rpc(
            "issue_friend_vouchers",
        );

        if (friendError) {
            // Said and carried on: the other vouchers in this run are
            // already issued and still have to be sent.
            console.error("Automations: failed to issue friend vouchers", friendError);
        } else {
            vouchers.push(...((friends ?? []) as IssuedVoucher[]));
        }
    }

    await attachLogos(vouchers);

    // Beside the email, and before it: the voucher is already theirs,
    // and a failed send must not be the reason nobody hears about it.
    // The rows carry no user id, so the wallet is asked who they belong
    // to — one query for the lot rather than a lookup each.
    await notifyAboutVouchers(vouchers);

    const { sent, sentTo } = await sendEmails(vouchers.map(automationEmail));

    // The voucher is the customer's reward, so a failed send must never
    // delete it the way the other scheduled emails release their claim.
    // Instead only the ones that got through are stamped; the rest come
    // back on the next run until they expire.
    const delivered = vouchers.filter((voucher) => sentTo.includes(voucher.email));

    if (delivered.length > 0) {
        const { error: stampError } = await createAdminClient()
            .from("reward_vouchers")
            .update({ emailed_at: new Date().toISOString() })
            .in("id", delivered.map((voucher) => voucher.voucher_id));

        if (stampError) {
            // Not stamping means a second email, which is better than a
            // reward nobody was told about, but say so.
            console.error("Automations: could not mark vouchers as emailed", stampError);
        }
    }

    return { issued: vouchers.length, sent };
}

// Is this one on for this business?
//
// A missing row means the kind's own default, not off. The backfill
// in 20270416090000 writes new_offer rows for the businesses that
// existed the day it ran, and a migration cannot write rows for
// businesses that do not exist yet -- so a business signing up
// afterwards would have had its new-offer emails switched off by a
// column default nobody chose.
//
// Reading it this way means the answer is the same for a business
// that joined last year and one that joined this morning, and the
// default lives in one place beside the words.
export function isOn(
    kind: AutomationKind,
    saved: { enabled: boolean } | null | undefined,
) {
    return saved?.enabled ?? automationDetails[kind].defaultOn;
}

// The words this business sends, theirs or ours.
export function messageFor(
    kind: AutomationKind,
    saved: { message?: string | null } | null | undefined,
) {
    return saved?.message?.trim() || automationDetails[kind].defaultMessage;
}

// Which placeholders mean anything for a given message.
//
// Offering all four everywhere is how {stamps left} ended up on
// "bring a friend", where there is no card and no number to put in
// it: the chip would drop in something that renders as nothing.
//
//   business     always. Every message is from somebody.
//   reward       wherever there is one -- the stamp card's reward for
//                the three card messages, the voucher's for the four
//                that issue one. New offer has neither.
//   stamps left  only where there are stamps still to collect. A full
//                card has none left, so reward_ready is out.
//   offer        only the message that is about an offer.
export function placeholdersFor(kind: AutomationKind): Placeholder[] {
    const shape = automationDetails[kind];
    const list: Placeholder[] = ["business"];

    if (kind !== "new_offer") list.push("reward");
    if (shape.card && kind !== "reward_ready") list.push("stamps left");
    if (kind === "new_offer") list.push("offer");

    return list;
}
