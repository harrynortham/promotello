import { automationDetails, type AutomationKind } from "@/lib/automations";
import { fillIn } from "@/lib/automation-message";
import { brandedEmail, sendEmails, type Email } from "@/lib/email";
import { londonDay, oneADay, type Nudge } from "@/lib/one-a-day";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/utils/supabase/admin";

// The three messages about a stamp card, sent and written down.
//
// automation_messages_due() decides who is owed one: the plan check
// and the consent check live there. This sends them, applies the
// one-a-day rule to the one that is a nudge, and records what
// actually went out -- after it went out, so a failed send comes back
// round rather than being marked done.

export type DueMessage = {
    kind: Extract<AutomationKind, "card_welcome" | "nearly_there" | "reward_ready">;
    business_id: string;
    business_name: string;
    card_id: string;
    cycle: number;
    email: string;
    first_name: string | null;
    stamps: number;
    stamps_required: number;
    stamps_left: number;
    reward: string;
    // The business's own line, or null for ours.
    message: string | null;
    unsubscribe_token: string | null;
};

// The one line they wrote, with this card's numbers in it.
export function lineFor(due: DueMessage) {
    const words = due.message?.trim() || automationDetails[due.kind].defaultMessage;

    return fillIn(words, {
        business: due.business_name,
        reward: due.reward,
        "stamps left": String(due.stamps_left),
    });
}

export function cardMessageEmail(due: DueMessage): Email {
    const shape = automationDetails[due.kind];
    const hello = due.first_name ? `Hi ${due.first_name},` : null;
    const line = lineFor(due);

    const subject =
        due.kind === "card_welcome"
            ? `Your stamp card at ${due.business_name}`
            : due.kind === "reward_ready"
                ? `Your reward at ${due.business_name} is ready`
                : `One more stamp at ${due.business_name}`;

    // A nudge carries a way to stop it. A service message is about a
    // card they are holding and does not, the same as the email that
    // sent them the card in the first place (lib/guest-card-email.ts).
    const unsubscribeUrl = due.unsubscribe_token
        ? absoluteUrl(`/unsubscribe/${due.unsubscribe_token}`)
        : null;

    const { html, text } = brandedEmail({
        business: { name: due.business_name, logoUrl: null },
        eyebrow: due.business_name,
        title: shape.title,
        // Their line is the only part they wrote, and it is text: it
        // goes through the same escaping as every other paragraph.
        paragraphs: [hello, line].filter((part): part is string => Boolean(part)),
        details: [
            {
                label: "Your card",
                text: `${due.stamps} of ${due.stamps_required} stamps. ${
                    due.stamps >= due.stamps_required ? "Ready now" : "Next up"
                }: ${due.reward}.`,
            },
        ],
        action: { label: "Open my card", url: absoluteUrl("/dashboard/stamp-cards") },
        footer: unsubscribeUrl
            ? `You're getting this because you follow ${due.business_name} on Promotello.`
            : `You're getting this because you have a stamp card at ${due.business_name}.`,
        footerLinks: unsubscribeUrl
            ? [
                  { label: `Unsubscribe from ${due.business_name}`, url: unsubscribeUrl },
                  { label: "Email settings", url: absoluteUrl("/account/notifications") },
              ]
            : [],
    });

    return {
        to: due.email,
        subject,
        html,
        text,
        senderName: due.business_name,
        ...(due.unsubscribe_token
            ? {
                  headers: {
                      "List-Unsubscribe": `<${absoluteUrl(`/api/unsubscribe/${due.unsubscribe_token}`)}>`,
                      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                  },
              }
            : {}),
    };
}

export async function runCardMessages(scope?: { businessId: string }) {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("automation_messages_due");

    if (error) {
        console.error("Card messages: could not work out who is due one", error);
        return { sent: 0, held: 0 };
    }

    const all = ((data ?? []) as DueMessage[]).filter(
        (due) => !scope || due.business_id === scope.businessId,
    );

    // Service messages go whatever else happened today. Only the nudge
    // queues behind the rest.
    const service = all.filter((due) => automationDetails[due.kind].service);
    const nudges = all.filter((due) => !automationDetails[due.kind].service);

    const today = londonDay(new Date());

    // Who has already heard from which business today, so a second run
    // in one day does not undo the first.
    const { data: spoken } = await admin
        .from("automation_sends")
        .select("business_id, guest_email, user_id")
        .gte("sent_at", `${today}T00:00:00Z`);

    const already = new Set(
        ((spoken ?? []) as { business_id: string; guest_email: string | null }[]).map(
            (row) => `${row.business_id}:${row.guest_email ?? ""}`,
        ),
    );

    const { send } = oneADay<DueMessage>(
        nudges.map(
            (due): Nudge<DueMessage> => ({
                recipient: due.email,
                businessId: due.business_id,
                hasReward: false,
                stillTrue: true,
                payload: due,
            }),
        ),
        already,
    );

    const going = [...service, ...send.map((one) => one.payload)];

    if (going.length === 0) return { sent: 0, held: nudges.length - send.length };

    const { sentTo } = await sendEmails(going.map(cardMessageEmail));
    const landed = going.filter((due) => sentTo.includes(due.email));

    if (landed.length > 0) {
        // Written after the send, not before: a message that never
        // left must come round again.
        await admin.from("automation_sends").insert(
            landed.map((due) => ({
                business_id: due.business_id,
                kind: due.kind,
                card_id: due.card_id,
                cycle: due.cycle,
                guest_email: due.email,
                sent_at: new Date().toISOString(),
            })),
        );
    }

    return { sent: landed.length, held: nudges.length - send.length };
}
