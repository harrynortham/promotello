"use server";

import { alertNewOffer, alertOfferEdit } from "@/lib/business-review-emails";
import { revalidatePath } from "next/cache";

import { createClient } from "@/utils/supabase/server";


// A live offer's wording, discount or terms changed.
//
// It used to go back in the queue, which took it off the page while
// it waited. It stays up now and this is the notice
// (20270401090000): the eyes stay on it, and the shop is never
// closed by an edit.
export async function tellUsTheOfferChanged(offerId: string) {
    const supabase = await createClient();

    const [{ data: { user } }, { data: offer }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("offers").select("business_id").eq("id", offerId).maybeSingle(),
    ]);

    if (!user?.email || !offer) return { alerted: false };

    const { data: canManage } = await supabase.rpc("is_business_member", {
        requested_business_id: offer.business_id,
        minimum_role: "admin",
    });

    if (!canManage) return { alerted: false };

    const { sent } = await alertOfferEdit(offerId, user.email);
    return { alerted: sent > 0 };
}

// Pausing, resuming, running an ended offer again, and finishing a
// draft (docs/restyle/mockups/66-dashboard-offers-list.html).
//
// paused_at is the owner's switch. plan_paused_at is ours, set on a
// downgrade, and nothing here touches it -- so resuming cannot undo a
// plan limit (20270331090000).

async function offerForMember(offerId: string) {
    const supabase = await createClient();

    const { data } = await supabase
        .from("offers")
        .select("id, business_id, title, description, terms, discount, kind, kind_value, kind_quantity, kind_item, available_days, available_from, available_until, audience, max_redemptions, image_url, category_id")
        .eq("id", offerId)
        .maybeSingle();

    return { supabase, offer: data };
}

export async function pauseOffer(offerId: string) {
    const { supabase, offer } = await offerForMember(offerId);
    if (!offer) return { error: "We couldn't find that offer." };

    const { error } = await supabase
        .from("offers")
        .update({ paused_at: new Date().toISOString() })
        .eq("id", offerId);

    if (error) return { error: error.message };

    revalidatePath(`/business/${offer.business_id}/offers`);
    return {};
}

export async function resumeOffer(offerId: string) {
    const { supabase, offer } = await offerForMember(offerId);
    if (!offer) return { error: "We couldn't find that offer." };

    const { error } = await supabase
        .from("offers")
        .update({ paused_at: null })
        .eq("id", offerId);

    // The Free plan's one live offer is counted by a trigger, so
    // resuming a second one is refused there rather than here.
    if (error) return { error: error.message };

    revalidatePath(`/business/${offer.business_id}/offers`);
    return {};
}

// "Run it again": the same offer, as a new draft. A copy rather than a
// new expiry date on the old one, so what it did last time stays
// readable next to what it does this time.
export async function runOfferAgain(offerId: string) {
    const { supabase, offer } = await offerForMember(offerId);
    if (!offer) return { error: "We couldn't find that offer." };

    const { id: _id, business_id, ...fields } = offer;
    void _id;

    const { data: created, error } = await supabase
        .from("offers")
        .insert({
            ...fields,
            business_id,
            draft_at: new Date().toISOString(),
            // A month from today, which the editor is for changing.
            expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                .toISOString()
                .slice(0, 10),
        })
        .select("id")
        .single();

    if (error) return { error: error.message };

    revalidatePath(`/business/${business_id}/offers`);
    return { offerId: created.id as string };
}

// "Save for later": the offer exists but no customer can see it.
//
// draft_at is what hides it (20270331090000), and the plan limit
// skips drafts, so a Free business with one live offer can still
// write the next one.
export async function saveOfferAsDraft(offerId: string) {
    const { supabase, offer } = await offerForMember(offerId);
    if (!offer) return { error: "We couldn't find that offer." };

    const { error } = await supabase
        .from("offers")
        .update({ draft_at: new Date().toISOString() })
        .eq("id", offerId);

    if (error) return { error: error.message };

    revalidatePath(`/business/${offer.business_id}/offers`);
    return {};
}

// And out of the drawer: "Finish it" on a draft.
export async function putOfferLive(offerId: string) {
    const { supabase, offer } = await offerForMember(offerId);
    if (!offer) return { error: "We couldn't find that offer." };

    const { error } = await supabase
        .from("offers")
        .update({ draft_at: null })
        .eq("id", offerId);

    // The Free plan's one live offer is counted by a trigger, so a
    // second one is refused there with its own message rather than
    // being checked twice.
    if (error) return { error: error.message };

    revalidatePath(`/business/${offer.business_id}/offers`);
    return {};
}
