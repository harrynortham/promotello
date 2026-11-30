import { test } from "node:test";
import { mkdirSync, writeFileSync } from "node:fs";

import { cardMessageEmail, type DueMessage } from "@/lib/card-messages";
import { automationEmail, automationDetails, type IssuedVoucher, type RewardAutomationKind } from "@/lib/automations";
import { newOfferEmail } from "@/lib/new-offer-email";

// Renders each of the eight to a file so they can be opened and
// looked at. Not an assertion about how they look -- a way to look.
test("render the eight for a human to check", () => {
    // Ignored by git. `npm run test:unit` writes them; open one to look.
    const out = "tmp/emails";
    mkdirSync(out, { recursive: true });

    const card = (kind: DueMessage["kind"], over: Partial<DueMessage> = {}): DueMessage => ({
        kind,
        business_id: "b1",
        business_name: "Harbour Grind",
        card_id: "c1",
        cycle: 0,
        email: "priya@example.test",
        first_name: "Priya",
        stamps: kind === "reward_ready" ? 8 : kind === "nearly_there" ? 7 : 1,
        stamps_required: 8,
        stamps_left: kind === "reward_ready" ? 0 : kind === "nearly_there" ? 1 : 7,
        reward: "A free coffee of your choice",
        message: null,
        unsubscribe_token: kind === "nearly_there" ? "unsub-token" : null,
        ...over,
    });

    for (const kind of ["card_welcome", "nearly_there", "reward_ready"] as const) {
        writeFileSync(`${out}/${kind}.html`, cardMessageEmail(card(kind)).html);
    }

    const voucher = (kind: RewardAutomationKind): IssuedVoucher => ({
        voucher_id: "v1",
        kind,
        reward: automationDetails[kind].defaultReward ?? "A free coffee",
        code: "7F3A9C2E10",
        expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        business_id: "b1",
        business_name: "Harbour Grind",
        email: "priya@example.test",
        first_name: "Priya",
        unsubscribe_token: "unsub-token",
        terms: "One per customer.",
        image_url: null,
        business_logo_url: null,
    });

    for (const kind of ["welcome", "birthday", "winback", "brought_a_friend"] as const) {
        writeFileSync(`${out}/${kind}.html`, automationEmail(voucher(kind)).html);
    }

    writeFileSync(
        `${out}/new_offer.html`,
        newOfferEmail(
            {
                title: "Free pastry with any hot drink before 10am",
                slug: "free-pastry",
                discount: "Free pastry",
                description: "The usual one.",
                expires_at: null,
                businesses: { name: "Harbour Grind" },
            } as never,
            "priya@example.test",
            "unsub-token",
            automationDetails.new_offer.defaultMessage,
        ).html,
    );
});
