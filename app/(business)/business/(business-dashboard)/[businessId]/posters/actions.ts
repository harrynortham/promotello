"use server";
import { POSTER_SIZES } from "@/lib/poster-sizes";
import { wifiProblem, type WifiSecurity } from "@/lib/wifi";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/utils/supabase/server";
import { POSTER_LAYOUTS } from "@/components/qr-poster";
import { CARD_COLOURS, DEFAULT_CARD_COLOUR } from "@/lib/stamp-card-design";
import { CUSTOM_COLOUR, isHexColour } from "@/lib/poster-colour";

async function requireUser() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/business/dashboard");
    }

    return { supabase, user };
}

// Read from the palette, not written out again. This was copied here
// "so this server file does not pull in the palette's React side" --
// lib/stamp-card-design.ts has no React in it, and lib/poster-colour.ts
// already resolves a poster's colour name through it. The copy still
// listed navy, forest, plum, ocean and charcoal, so after the restyle
// a poster in any of the eight shop accents was refused as invalid
// and the screen said "error=create". Only coral was in both lists.
const POSTER_COLOURS: string[] = Object.keys(CARD_COLOURS);

// The targets that are not an offer. Everything else in the field is an
// offer's id, so a new one has to be named here or it would be stored as
// one and the poster would point at nothing.
function isTargetless(target: string) {
    return (
        target === "business"
        || target === "stamp_card"
        || target === "follow"
        || target === "review"
    );
}

export async function createQrCode(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const label = String(formData.get("label") ?? "").trim();
    const target = String(formData.get("target") ?? "business");
    const posterColour = String(formData.get("posterColour") ?? DEFAULT_CARD_COLOUR);
    const posterLayout = String(formData.get("posterLayout") ?? "classic");
    // The paper it is meant for, so the list can say so later. The
    // database holds the same list as lib/poster-sizes.ts.
    const posterSizeValue = POSTER_SIZES.some(
        (one) => one.value === formData.get("posterSize"),
    )
        ? String(formData.get("posterSize"))
        : "a4";
    const posterHeader = String(formData.get("posterHeader") ?? "");
    const posterAccent = String(formData.get("posterAccent") ?? "");
    // Their own palette only counts when both halves arrived.
    const ownColours =
        posterColour === CUSTOM_COLOUR && isHexColour(posterHeader) && isHexColour(posterAccent);
    const posterEyebrow = String(formData.get("posterEyebrow") ?? "").trim();
    const posterHeadline = String(formData.get("posterHeadline") ?? "").trim();
    const posterDescription = String(formData.get("posterDescription") ?? "").trim();
    const stampCardProgramId = String(formData.get("stampCardProgramId") ?? "");
    const page = `/business/${businessId}/posters`;

    if (label.length < 2 || label.length > 60) {
        redirect(`${page}?error=label`);
    }

    if (
        !(POSTER_COLOURS.includes(posterColour) || ownColours) ||
        !POSTER_LAYOUTS.some((option) => option.value === posterLayout) ||
        posterEyebrow.length > 40 ||
        posterHeadline.length > 90 ||
        posterDescription.length > 140
    ) {
        redirect(`${page}?error=create`);
    }

    const { supabase, user } = await requireUser();

    // RLS checks the user is an admin and the offer belongs to the business;
    // triggers enforce the Free plan's single code (P0004) and that the
    // business is approved (P0003).
    // A code opens one thing: the business page, an offer, or the card.
    const { data, error } = await supabase.from("qr_codes").insert({
        business_id: businessId,
        label,
        offer_id: isTargetless(target) ? null : target,
        stamp_card_program_id: target === "stamp_card" ? (stampCardProgramId || null) : null,
        follows: target === "follow",
        reviews: target === "review",
        poster_colour: posterColour,
        poster_layout: posterLayout,
        poster_size: posterSizeValue,
        poster_header: ownColours ? posterHeader : null,
        poster_accent: ownColours ? posterAccent : null,
        // Empty means the poster works the words out from the offer.
        poster_eyebrow: posterEyebrow || null,
        poster_headline: posterHeadline || null,
        // Only an offer poster has this line, and only the words the
        // business kept or wrote are stored.
        poster_description: target === "business" ? null : posterDescription || null,
        created_by: user.id,
    }).select("id").single();

    if (error) {
        const reason =
            { P0004: "limit", P0005: "review_limit", P0003: "approval" }[error.code] ?? "create";
        redirect(`${page}?error=${reason}`);
    }

    revalidatePath(page);
    // Which one: a business with several posters up needs to be told
    // what it just made, not that it made something.
    // Mockup 102 is the third step, not the list: a poster that has
    // just been made is one somebody is about to print.
    redirect(data?.id ? `${page}/${data.id}/print?created=1` : `${page}?created=1`);
}

export async function deleteQrCode(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const codeId = String(formData.get("codeId") ?? "");
    const { supabase } = await requireUser();

    const { error } = await supabase
        .from("qr_codes")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", codeId)
        .eq("business_id", businessId);

    if (error) {
        redirect(`/business/${businessId}/posters?error=delete`);
    }

    revalidatePath(`/business/${businessId}/posters`);
}

// Point a printed code at something else. The poster in the window is the
// expensive part, not the code behind it, so an offer that ends should
// never mean a reprint.
export async function pointQrCode(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const codeId = String(formData.get("codeId") ?? "");
    const target = String(formData.get("target") ?? "business");
    const stampCardProgramId = String(formData.get("stampCardProgramId") ?? "");
    const page = `/business/${businessId}/posters`;

    const { supabase } = await requireUser();

    // RLS checks the admin role and that the offer or card is this
    // business's own.
    const { error } = await supabase
        .from("qr_codes")
        .update({
            offer_id: isTargetless(target) ? null : target,
            stamp_card_program_id: target === "stamp_card" ? stampCardProgramId || null : null,
            follows: target === "follow",
            reviews: target === "review",
            // Whatever it used to say, it says this now.
            former_target: null,
        })
        .eq("id", codeId)
        .eq("business_id", businessId);

    if (error) {
        redirect(`${page}?error=point`);
    }

    revalidatePath(page);
    redirect(`${page}?pointed=1`);
}

// Un-retire a code. Worth offering because the poster it was printed on
// is usually still up: that is how the business noticed.
export async function restoreQrCode(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const codeId = String(formData.get("codeId") ?? "");
    const page = `/business/${businessId}/posters`;

    const { supabase } = await requireUser();

    const { error } = await supabase
        .from("qr_codes")
        .update({ archived_at: null })
        .eq("id", codeId)
        .eq("business_id", businessId);

    if (error) {
        // The Free plan's one-code limit is enforced on update too.
        redirect(`${page}?error=${error.code === "P0004" ? "limit" : "restore"}`);
    }

    revalidatePath(page);
    redirect(`${page}?restored=1`);
}

// The guest network, for the two-code poster.
//
// Stored on its own row rather than on the business, because RLS is
// row-level: a password on businesses is a password anybody reading a
// business row can read. Written through RLS as the person doing it,
// which is already gated on being an admin here.
export async function saveWifi(businessId: string, formData: FormData) {
    const ssid = String(formData.get("ssid") ?? "").trim();
    const security = String(formData.get("security") ?? "WPA") as WifiSecurity;
    const password = String(formData.get("password") ?? "").trim();
    const hidden = formData.get("hidden") === "on";

    // Clearing it is saying "we have no guest Wi-Fi", which is a real
    // answer and not an error.
    if (!ssid && !password) {
        const supabase = await createClient();
        await supabase.from("business_wifi").delete().eq("business_id", businessId);
        revalidatePath(`/business/${businessId}/posters`);
        return { error: undefined };
    }

    const problem = wifiProblem({ ssid, password, security });
    if (problem) return { error: problem };

    const supabase = await createClient();

    const { error } = await supabase.from("business_wifi").upsert(
        {
            business_id: businessId,
            ssid,
            password: security === "nopass" ? null : password,
            security,
            hidden,
        },
        { onConflict: "business_id" },
    );

    if (error) return { error: error.message };

    revalidatePath(`/business/${businessId}/posters`);
    return { error: undefined };
}

// Change the look of a poster that already exists (mockup 101, opened
// from the list). The code and the link never change, so nothing needs
// reprinting unless the business wants the new look on paper.
//
// The same checks as making one: RLS limits writing to the business's
// own row, and only an owner or admin gets here. No plan check, because
// this makes no new poster -- the limit counts posters, not edits.
export async function savePosterLook(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const codeId = String(formData.get("codeId") ?? "");
    const label = String(formData.get("label") ?? "").trim();
    const page = `/business/${businessId}/posters`;

    if (label.length < 2 || label.length > 60) {
        redirect(`${page}/${codeId}/look?error=label`);
    }

    const posterColour = String(formData.get("posterColour") ?? DEFAULT_CARD_COLOUR);
    const posterLayout = String(formData.get("posterLayout") ?? "classic");
    const posterSizeValue = POSTER_SIZES.some((one) => one.value === formData.get("posterSize"))
        ? String(formData.get("posterSize"))
        : "a4";

    const { supabase } = await requireUser();

    const { error } = await supabase
        .from("qr_codes")
        .update({
            label,
            poster_colour: posterColour,
            poster_layout: posterLayout,
            poster_size: posterSizeValue,
            poster_eyebrow: String(formData.get("posterEyebrow") ?? "").trim() || null,
            poster_headline: String(formData.get("posterHeadline") ?? "").trim() || null,
            poster_description: String(formData.get("posterDescription") ?? "").trim() || null,
        })
        .eq("id", codeId)
        .eq("business_id", businessId);

    if (error) {
        redirect(`${page}/${codeId}/look?error=save`);
    }

    revalidatePath(page);
    redirect(`${page}?restyled=1`);
}
