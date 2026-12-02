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
    // Everything this touches belongs to the one business every spec
    // shares, so it has to hand back a way to put it as it was. The
    // first version of this did not, and business-onboarding -- which
    // clears the description to make the checklist offer a step --
    // found a business that already had one.
    const { data: was } = await client
        .from("businesses")
        .select("logo_url, description, bio_accent, bio_link_copied_at, handle_chosen_at")
        .eq("id", businessId)
        .single();

    const inserted: { table: string; ids: string[] }[] = [];
    const printed: string[] = [];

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

    const countIn = async (table: string) =>
        (
            await client
                .from(table)
                .select("*", { count: "exact", head: true })
                .eq("business_id", businessId)
        ).count;

    if (!(await countIn("business_handles"))) {
        const { data, error } = await client
            .from("business_handles")
            .insert({
                business_id: businessId,
                handle: `e2e-setup-${Date.now()}`,
                is_current: true,
            })
            .select("id");

        expect(error, "seeding a handle").toBeNull();
        inserted.push({ table: "business_handles", ids: (data ?? []).map((r) => r.id) });
    }

    if (!(await countIn("business_hours"))) {
        const { data, error } = await client
            .from("business_hours")
            .insert(
                [0, 1, 2, 3, 4, 5, 6].map((day_of_week) => ({
                    business_id: businessId,
                    day_of_week,
                    opens_at: "09:00",
                    closes_at: "17:00",
                })),
            )
            .select("id");

        expect(error, "seeding opening hours").toBeNull();
        inserted.push({ table: "business_hours", ids: (data ?? []).map((r) => r.id) });
    }

    if (!(await countIn("business_locations"))) {
        // An address has to name a real area: a trigger refuses one
        // that does not (docs/MULTI-CITY.md).
        const { data: area } = await client
            .from("areas")
            .select("id, city_id, cities ( name )")
            .limit(1)
            .single();

        const city = Array.isArray(area!.cities) ? area!.cities[0] : area!.cities;

        const { data, error } = await client
            .from("business_locations")
            .insert({
                business_id: businessId,
                name: "Main",
                address_line_1: "1 Test Street",
                city: (city as { name: string }).name,
                city_id: area!.city_id,
                area_id: area!.id,
                postal_code: "BS1 1AA",
            })
            .select("id");

        expect(error, "seeding an address").toBeNull();
        inserted.push({ table: "business_locations", ids: (data ?? []).map((r) => r.id) });
    }

    const { data: unprinted } = await client
        .from("qr_codes")
        .select("id")
        .eq("business_id", businessId)
        .is("poster_printed_at", null);

    if (unprinted?.length) {
        printed.push(...unprinted.map((row) => row.id));
        await client
            .from("qr_codes")
            .update({ poster_printed_at: new Date().toISOString() })
            .in("id", printed);
    }

    if (!(await countIn("qr_codes"))) {
        const { data, error } = await client
            .from("qr_codes")
            .insert({
                business_id: businessId,
                label: `E2E setup ${Date.now()}`,
                // The step is whether one has been printed, not
                // whether a code exists.
                poster_printed_at: new Date().toISOString(),
            })
            .select("id");

        expect(error, "seeding a poster").toBeNull();
        inserted.push({ table: "qr_codes", ids: (data ?? []).map((r) => r.id) });
    }

    return async function putItBack() {
        await client.from("businesses").update(was!).eq("id", businessId);

        for (const { table, ids } of inserted) {
            if (ids.length) await client.from(table).delete().in("id", ids);
        }

        if (printed.length) {
            await client.from("qr_codes").update({ poster_printed_at: null }).in("id", printed);
        }
    };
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
