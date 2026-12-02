import { expect } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";

// Opening a stamp card in a test.
//
// Every spec shares one seeded business (tests/global-setup.ts), and
// the database allows that business one open card at a time:
//
//   create unique index loyalty_programs_one_open_idx
//     on loyalty_programs (business_id)
//     where is_active and closed_at is null;
//
// So a spec that opens a card and leaves it open breaks the next
// spec that opens one, and the one after that. The failures land
// nowhere near the cause: the insert returns null, and the test dies
// later reading .id off it, or waiting for a page that was never
// going to have a card on it.
//
// This closes whatever is open first, then inserts, then checks. Use
// it instead of inserting into stamp_card_programs by hand.

export async function closeOpenCards(client: SupabaseClient, businessId: string) {
    const { data: open } = await client
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null);

    for (const row of open ?? []) {
        await client
            .from("stamp_card_programs")
            .update({ closed_at: new Date().toISOString() })
            .eq("id", row.id);
    }

    return (open ?? []).length;
}

type CardFields = Record<string, unknown>;

export async function openCard(
    client: SupabaseClient,
    businessId: string,
    fields: CardFields = {},
) {
    await closeOpenCards(client, businessId);

    const { data, error } = await client
        .from("stamp_card_programs")
        .insert({
            business_id: businessId,
            name: `E2E card ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            stamps_required: 8,
            reward: "a free coffee",
            is_active: true,
            ...fields,
        })
        .select("*")
        .single();

    // Named, because "Cannot read properties of null" three lines
    // later is how this cost an afternoon.
    expect(error, `opening a stamp card for ${businessId}`).toBeNull();

    return data!;
}
