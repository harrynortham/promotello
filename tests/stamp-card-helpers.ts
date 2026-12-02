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

// Finishing a business's setup checklist.
//
// The dashboard holds its numbers back until the checklist is done
// (isLive && stepsLeft === 0 && hasNumbers), which is right: a
// business that has not finished setting up does not want three
// counts of nothing above the thing it still has to do.
//
// The seeded business in tests/global-setup.ts has a description and
// little else, so any test about those numbers has to finish the job
// first. lib/setup-steps.ts is the list this satisfies.
export async function finishSetup(client: SupabaseClient, businessId: string) {
    await client
        .from("businesses")
        .update({
            logo_url: "https://example.test/logo.png",
            description: "A test business with its setup finished.",
            bio_accent: "#C8F53C",
            bio_link_copied_at: new Date().toISOString(),
            handle_chosen_at: new Date().toISOString(),
        })
        .eq("id", businessId);

    const { count: handles } = await client
        .from("business_handles")
        .select("*", { count: "exact", head: true })
        .eq("business_id", businessId);

    if (!handles) {
        const { error } = await client.from("business_handles").insert({
            business_id: businessId,
            handle: `e2e-setup-${Date.now()}`,
            is_current: true,
        });
        expect(error, "seeding a handle").toBeNull();
    }

    const { count: hours } = await client
        .from("business_hours")
        .select("*", { count: "exact", head: true })
        .eq("business_id", businessId);

    if (!hours) {
        const { error } = await client.from("business_hours").insert(
            [0, 1, 2, 3, 4, 5, 6].map((day_of_week) => ({
                business_id: businessId,
                day_of_week,
                opens_at: "09:00",
                closes_at: "17:00",
            })),
        );
        expect(error, "seeding opening hours").toBeNull();
    }

    const { count: places } = await client
        .from("business_locations")
        .select("*", { count: "exact", head: true })
        .eq("business_id", businessId);

    if (!places) {
        // An address has to name a real area: a trigger refuses one
        // that does not (docs/MULTI-CITY.md).
        const { data: area } = await client
            .from("areas")
            .select("id, city_id, cities ( name )")
            .limit(1)
            .single();

        const city = Array.isArray(area!.cities) ? area!.cities[0] : area!.cities;

        const { error } = await client.from("business_locations").insert({
            business_id: businessId,
            name: "Main",
            address_line_1: "1 Test Street",
            city: (city as { name: string }).name,
            city_id: area!.city_id,
            area_id: area!.id,
            postal_code: "BS1 1AA",
        });
        expect(error, "seeding an address").toBeNull();
    }

    const { count: codes } = await client
        .from("qr_codes")
        .select("*", { count: "exact", head: true })
        .eq("business_id", businessId);

    await client
        .from("qr_codes")
        .update({ poster_printed_at: new Date().toISOString() })
        .eq("business_id", businessId)
        .is("poster_printed_at", null);

    if (!codes) {
        const { error } = await client.from("qr_codes").insert({
            business_id: businessId,
            label: `E2E setup ${Date.now()}`,
            // The step is whether one has been printed, not whether
            // a code exists.
            poster_printed_at: new Date().toISOString(),
        });
        expect(error, "seeding a poster").toBeNull();
    }
}

// Something for the dashboard's three counts to show.
//
// They are held back until there is at least one of: an offer used
// this week, a follower gained this week, or a coupon still out
// there. A business with a finished checklist and nothing happening
// still shows nothing, which is the point of them.
export async function giveThemANumber(
    client: SupabaseClient,
    businessId: string,
    userId: string,
) {
    const { error } = await client
        .from("business_followers")
        .upsert({ business_id: businessId, user_id: userId }, { onConflict: "business_id,user_id" });

    expect(error, "seeding a follower").toBeNull();
}
