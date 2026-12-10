import { addressParts, directionsUrl, type AddressFields } from "@/lib/address";
import { byLatestStamp, liveCardsFirst } from "@/lib/stamp-card-state";

export { byLatestStamp };
import { createClient } from "@/utils/supabase/server";

// The signed-in customer's stamp cards, newest first. Shared by the
// stamp cards page and the dashboard.

type CardRow = {
    id: string;
    card_code: string;
    stamps: number;
    rewards_redeemed: number;
    created_at: string;
    last_stamped_at: string | null;
    finished_at: string | null;
    stamp_card_programs: {
        id: string;
        closed_at: string | null;
        stamps_required: number;
        reward: string;
        terms: string | null;
        card_colour: string | null;
        card_header: string | null;
        card_accent: string | null;
        stamp_icon: string | null;
        is_active: boolean;
        businesses: CardBusiness | CardBusiness[] | null;
    } | null;
};

type CardBusiness = {
    id: string;
    slug: string;
    name: string;
    logo_url: string | null;
    is_sample: boolean;
    // A place's page is at its handle (20270327090000), not its
    // slug. The card's band links to it.
    business_handles?: { handle: string; is_current: boolean }[] | null;
    // Where it is, for the directions button on a card's own page
    // (224). A place that has not said where it is has no button.
    business_locations?: AddressFields[] | null;
};

// Where to send somebody who wants to walk there, or nothing when the
// place has not said where it is.
export function directionsFor(business: CardBusiness | null | undefined) {
    return directionsUrl(addressParts(business?.business_locations?.[0]));
}

// Where the place's page is, or nothing when it has no handle.
export function placePath(business: CardBusiness | null | undefined) {
    const handle = business?.business_handles?.find((one) => one.is_current)?.handle;

    return handle ? `/@${handle}` : undefined;
}

export type CustomerStampCardCard = {
    id: string;
    code: string;
    stamps: number;
    rewardsRedeemed: number;
    programId: string;
    stampsRequired: number;
    reward: string;
    terms: string | null;
    cardColour: string | null;
    // The business's own two colours, where cardColour is "custom".
    cardHeader: string | null;
    cardAccent: string | null;
    stampIcon: string | null;
    active: boolean;
    rewardReady: boolean;
    // The business has stopped handing this card out: it fills once,
    // pays out once and is finished
    // (20261226090000_a_closed_card_gets_one_last_lap.sql).
    closed: boolean;
    finished: boolean;
    // When they started collecting on it (224 says so).
    startedAt: string;
    // When the wallet was last used, and when this card was done with:
    // what the list is put in order by (lib/stamp-card-state.ts).
    lastStampedAt: string | null;
    finishedAt: string | null;
    // The card they hold now at the same business, where the closed one
    // has been handed over.
    newCardProgramId: string | null;
    business: CardBusiness | null;
};

export async function getStampCards(userId: string): Promise<CustomerStampCardCard[]> {
    const supabase = await createClient();

    const { data } = await supabase
        .from("stamp_cards")
        .select(
            `
                id, card_code, stamps, rewards_redeemed, created_at, last_stamped_at, finished_at,
                stamp_card_programs ( id, closed_at, stamps_required, reward, terms, card_colour, card_header, card_accent, stamp_icon, is_active, businesses ( id, slug, name, logo_url, is_sample, business_handles ( handle, is_current ), business_locations ( address_line_1, address_line_2, city, region, postal_code ) ) )
            `,
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

    const cards = ((data ?? []) as unknown as CardRow[]).flatMap((card) => {
        const program = card.stamp_card_programs;

        if (!program) {
            return [];
        }

        return [{
            id: card.id,
            code: card.card_code,
            stamps: card.stamps,
            rewardsRedeemed: card.rewards_redeemed,
            programId: program.id,
            stampsRequired: program.stamps_required,
            reward: program.reward,
            terms: program.terms,
            cardColour: program.card_colour,
            cardHeader: program.card_header,
            cardAccent: program.card_accent,
            stampIcon: program.stamp_icon,
            active: program.is_active,
            rewardReady: card.stamps >= program.stamps_required && card.finished_at === null,
            closed: program.closed_at !== null,
            finished: card.finished_at !== null,
            startedAt: card.created_at,
            lastStampedAt: card.last_stamped_at,
            finishedAt: card.finished_at,
            newCardProgramId: null,
            business: Array.isArray(program.businesses) ? program.businesses[0] ?? null : program.businesses,
        }];
    });

    // A card that has nothing left to collect points at the one that
    // replaced it, which is in this same list: it was put there as the
    // old one filled. A closed card still filling says its own ending
    // and nothing else — the new one is not theirs yet.
    const openCard = new Map(
        cards
            .filter((card) => !card.closed && card.business)
            .map((card) => [card.business!.id, card.programId]),
    );

    return cards
        .map((card) => ({
            ...card,
            newCardProgramId: card.closed && card.business && (card.finished || card.rewardReady)
                ? openCard.get(card.business.id) ?? null
                : null,
        }))
        // Finished cards stay, as history, under the ones still going.
        .sort(liveCardsFirst);
}

// Rewards ready first, then the cards closest to one. The home shows
// two cards, where nearest-to-full is the better pair to pick; the
// list uses byLatestStamp.
export function byNextReward(a: CustomerStampCardCard, b: CustomerStampCardCard) {
    if (a.rewardReady !== b.rewardReady) return a.rewardReady ? -1 : 1;
    return b.stamps / b.stampsRequired - a.stamps / a.stampsRequired;
}
