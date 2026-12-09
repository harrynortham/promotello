"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { CARD_COLOURS, DEFAULT_CARD_COLOUR, STAMP_ICONS } from "@/lib/stamp-card-design";
import { createClient } from "@/utils/supabase/server";

// Read from the palette rather than written out again. They were
// copied here "so this server file does not pull in the palette's
// React-facing helpers" -- lib/stamp-card-design.ts has no React in it,
// and the copy went stale the moment the restyle changed the colours:
// it still listed navy, forest, plum, ocean and charcoal, so every
// card saved in one of the new eight was refused as invalid. Only
// coral is in both lists, which is why anybody who picked it got
// through and nobody else could make a stamp card at all.
//
// "custom" is the business's own two colours, which have to arrive
// with it.
const CARD_COLOUR_NAMES: string[] = Object.keys(CARD_COLOURS);
const CUSTOM = "custom";
const STAMP_ICON_NAMES: string[] = [...STAMP_ICONS];
const HEX = /^#[0-9a-f]{6}$/i;

function readProgramFields(formData: FormData) {
    const name = String(formData.get("name") ?? "").trim();
    const stampsRequired = Number(formData.get("stampsRequired"));
    const reward = String(formData.get("reward") ?? "").trim();
    const terms = String(formData.get("terms") ?? "").trim();
    const cardColour = String(formData.get("cardColour") ?? DEFAULT_CARD_COLOUR);
    const stampIcon = String(formData.get("stampIcon") ?? "check");
    const cardHeader = String(formData.get("cardHeader") ?? "").toUpperCase();
    const cardAccent = String(formData.get("cardAccent") ?? "").toUpperCase();

    const isCustom = cardColour === CUSTOM;
    const colourValid = isCustom
        ? HEX.test(cardHeader) && HEX.test(cardAccent)
        : CARD_COLOUR_NAMES.includes(cardColour);

    const valid =
        name.length >= 2 &&
        name.length <= 60 &&
        Number.isInteger(stampsRequired) &&
        stampsRequired >= 3 &&
        stampsRequired <= 20 &&
        reward.length >= 2 &&
        reward.length <= 80 &&
        terms.length <= 500 &&
        colourValid &&
        STAMP_ICON_NAMES.includes(stampIcon);

    return valid
        ? {
            name,
            stamps_required: stampsRequired,
            reward,
            terms: terms || null,
            card_colour: cardColour,
            stamp_icon: stampIcon,
            // Cleared for a named palette, so a card that was custom and
            // isn't any more doesn't keep half an old brand around.
            card_header: isCustom ? cardHeader : null,
            card_accent: isCustom ? cardAccent : null,
        }
        : null;
}

export async function saveStampCardProgram(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const programId = String(formData.get("programId") ?? "");
    // Replacing closes the card being offered and opens a new one in its
    // place, so a business is never without one and never has two.
    const replacing = formData.get("replacing") === "true";
    const page = `/business/${businessId}/stamp-card`;
    const fields = readProgramFields(formData);

    if (!fields) {
        redirect(`${page}?error=invalid`);
    }

    const supabase = await createClient();

    // RLS limits this to business admins; a trigger requires Pro to switch a
    // programme on, and another freezes the terms of a card people hold.
    // Read once, because the page is told which of the two happened:
    // "Save it for later" used to redirect to ?saved=1 like a card put
    // on offer, so the page said "Your stamp card is on offer" above a
    // dashed panel reading "NOTHING ON OFFER" (H5).
    const handedOut = formData.get("startNow") !== "no";

    const { error } = programId
        ? await supabase.from("stamp_card_programs").update(fields).eq("id", programId).eq("business_id", businessId)
        : replacing
            ? await supabase.rpc("replace_stamp_card", {
                requested_business_id: businessId,
                new_name: fields.name,
                new_stamps_required: fields.stamps_required,
                new_reward: fields.reward,
                new_terms: fields.terms,
                new_card_colour: fields.card_colour,
                new_stamp_icon: fields.stamp_icon,
                new_card_header: fields.card_header,
                new_card_accent: fields.card_accent,
            })
            // Mockup 98 ends on a choice: hand it out now, or keep
            // it for later. On goes through the same trigger as the
            // switch on the page, so a Free plan is turned down there
            // rather than here.
            : await supabase.from("stamp_card_programs").insert({
                ...fields,
                business_id: businessId,
                // Only mockup 98 asks this, and only it sends "no".
                // Every other form that reaches here means start it,
                // which is what the column default used to do.
                is_active: handedOut,
            });

    if (error) {
        const reason =
            error.code === "P0004"
                ? "pro"
                // 23505: two cards on offer can't share a name.
                : error.code === "23505"
                    ? "name"
                    : error.code === "P0006"
                        ? "frozen"
                        : "save";
        redirect(`${page}?error=${reason}`);
    }

    revalidatePath(page);
    redirect(`${page}?saved=${handedOut ? "1" : "later"}`);
}

// Taking a card off the page without taking it away from the people
// holding it: they carry on stamping, nobody new joins.
export async function closeStampCardProgram(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const programId = String(formData.get("programId") ?? "");
    const page = `/business/${businessId}/stamp-card`;

    const supabase = await createClient();
    const { error } = await supabase
        .from("stamp_card_programs")
        .update({ closed_at: new Date().toISOString() })
        .eq("id", programId)
        .eq("business_id", businessId);

    if (error) {
        redirect(`${page}?error=save`);
    }

    revalidatePath(page);
    redirect(`${page}?closed=1`);
}

// Handing a closed card out again. Only one card per business takes new
// joiners — a unique index says so — and the check is here as well, so
// the answer is a sentence rather than a constraint violation.
export async function reopenStampCardProgram(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const programId = String(formData.get("programId") ?? "");
    const page = `/business/${businessId}/stamp-card`;

    const supabase = await createClient();

    const { data: onOffer } = await supabase
        .from("stamp_card_programs")
        .select("id")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null)
        .limit(1)
        .maybeSingle();

    if (onOffer && onOffer.id !== programId) {
        redirect(`${page}?error=another`);
    }

    const { error } = await supabase
        .from("stamp_card_programs")
        .update({ closed_at: null })
        .eq("id", programId)
        .eq("business_id", businessId);

    if (error) {
        redirect(`${page}?error=${error.code === "23505" ? "another" : "save"}`);
    }

    revalidatePath(page);
    redirect(`${page}?reopened=1`);
}

export async function setStampCardProgramActive(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const programId = String(formData.get("programId") ?? "");
    const active = formData.get("active") === "true";
    const page = `/business/${businessId}/stamp-card`;

    const supabase = await createClient();
    const { error } = await supabase
        .from("stamp_card_programs")
        .update({ is_active: active })
        .eq("id", programId)
        .eq("business_id", businessId);

    if (error) {
        redirect(`${page}?error=${error.code === "P0004" ? "pro" : "save"}`);
    }

    revalidatePath(page);
    redirect(page);
}

// Staff type in the code shown under the customer's card QR.
export async function lookUpStampCardCard(formData: FormData) {
    const code = String(formData.get("code") ?? "").replace(/\s+/g, "").toUpperCase();

    if (!/^[A-Z0-9]{6,16}$/.test(code)) {
        redirect(`/business/${String(formData.get("businessId") ?? "")}/stampCard?error=code`);
    }

    redirect(`/stamp/${code}`);
}

// Saves just the look of the card. Returns the problem instead of
// redirecting, so the design dialog can stay open and say what went wrong.
export async function saveStampCardDesign(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const programId = String(formData.get("programId") ?? "");
    const cardColour = String(formData.get("cardColour") ?? "");
    const stampIcon = String(formData.get("stampIcon") ?? "");

    if (!CARD_COLOUR_NAMES.includes(cardColour) || !STAMP_ICON_NAMES.includes(stampIcon)) {
        return { error: "That card design isn't available. Please choose another." };
    }

    const supabase = await createClient();

    const { error } = await supabase
        .from("stamp_card_programs")
        .update({ card_colour: cardColour, stamp_icon: stampIcon })
        .eq("id", programId)
        .eq("business_id", businessId);

    if (error) {
        return { error: "We couldn't save the card design. Please try again." };
    }

    revalidatePath(`/business/${businessId}/stamp-card`);

    return { error: null };
}
