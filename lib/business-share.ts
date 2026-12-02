import { bioAccent } from "@/lib/bio-sections";
import { previewImageFor } from "@/lib/business-photos";
import { rewardWording } from "@/lib/stamp-card-design";
import { shareImage, type ShareImageFormat } from "@/lib/story-image";
import { createPublicClient } from "@/utils/supabase/public";

type SharedBusiness = {
    name: string;
    cover_image_url: string | null;
    bio_accent: string | null;
    logo_url: string | null;
    business_handles: { handle: string; is_current: boolean }[] | null;
    stamp_card_programs: {
        stamps_required: number;
        reward: string;
        is_active: boolean;
        closed_at: string | null;
    }[] | null;
    business_photos: { storage_path: string; sort_order: number; plan_paused_at: string | null }[] | null;
};

// A share image for a business's page. When the business runs a stamp card
// card it leads with that, because a card is a reason to come back rather
// than something that expires; otherwise it invites people to the page.
// Returns a 404 for a business customers can't see yet.
export async function businessShareImage(slug: string, format: ShareImageFormat) {
    return shareImageFor({ column: "slug", value: slug }, format);
}

// The same picture, asked for by handle. /@handle is the business's
// page now, and its share image has to come from somewhere.
export async function handleShareImage(handle: string, format: ShareImageFormat) {
    const { data: row } = await createPublicClient()
        .from("business_handles")
        .select("business_id")
        .eq("handle", handle.toLowerCase())
        .maybeSingle();

    return row
        ? shareImageFor({ column: "id", value: row.business_id }, format)
        : new Response("Not found", { status: 404 });
}

async function shareImageFor(
    by: { column: "slug" | "id"; value: string },
    format: ShareImageFormat,
) {
    const { data: business } = await createPublicClient()
        .from("businesses")
        .select(
            "name, bio_accent, cover_image_url, logo_url, business_handles ( handle, is_current ), stamp_card_programs ( stamps_required, reward, is_active, closed_at ), business_photos ( storage_path, sort_order, plan_paused_at )",
        )
        .eq(by.column, by.value)
        .eq("approval_status", "approved")
        .maybeSingle<SharedBusiness>();

    if (!business) {
        return new Response("Not found", { status: 404 });
    }

    // The one being handed out, not one people are finishing.
    const card = (business.stamp_card_programs ?? []).find(
        (programme) => programme.is_active && !programme.closed_at,
    );

    return shareImage(
        {
            eyebrow: card ? "Stamp card" : "On Promotello",
            headline: card
                ? `Collect ${card.stamps_required} stamps for ${rewardWording(card.reward)}`
                : `Find ${business.name} on Promotello`,
            badge: card ? "Free to join" : undefined,
            detail: card ? "Join by scanning in store, then show your card when you pay." : undefined,
            business: business.name,
            // Mockup 142's page carries colour in one place and so
            // does its link preview: the badge.
            accent: bioAccent(business.bio_accent),
            url: `promotello.com/@${
                business.business_handles?.find((row) => row.is_current)?.handle ?? ""
            }`,
            // Their first photo, the drawn cover, then the logo.
            // previewImageFor() is the only thing that answers this, so a
            // share image cannot show a different picture from the
            // page it links to.
            imageUrl:
                previewImageFor(
                    business.business_photos,
                    business,
                    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
                ) ?? business.logo_url,
        },
        format,
    );
}
