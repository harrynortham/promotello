import { notFound, redirect } from "next/navigation";

import { businessHasPro } from "@/lib/billing";
import { followPromises } from "@/lib/follow-promises";
import { qrSvg } from "@/lib/qr";
import { requestOrigin } from "@/lib/request-origin";
import { createClient } from "@/utils/supabase/server";

// Everything the poster designer needs, loaded the same way wherever it
// is shown: inline on the QR page for a business making its first code,
// and on /posters/new for one that already has some.
import { stillRunning } from "@/lib/offers";

export async function loadDesigner(businessId: string) {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/business/dashboard");
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership) {
        notFound();
    }

    const today = new Date().toISOString().slice(0, 10);

    const [{ data: offers }, { data: business }, { data: stampCard }, { count: codeCount }, hasPro, origin, promises] = await Promise.all([
        supabase
            .from("offers")
            .select("id, title, discount, description, approval_status")
            .eq("business_id", businessId)
            .in("approval_status", ["approved", "pending"])
            .or(stillRunning(today))
            .is("plan_paused_at", null)
            .order("created_at", { ascending: false }),
        supabase
            .from("businesses")
            .select("name, slug, logo_url, approval_status, google_review_url, bio_accent, business_locations ( region, city )")
            .eq("id", businessId)
            .maybeSingle(),
        supabase
            .from("stamp_card_programs")
            .select("id, name, stamps_required, reward, terms, card_colour, card_header, card_accent, stamp_icon")
            .eq("business_id", businessId)
            .eq("is_active", true)
            .is("closed_at", null)
            .maybeSingle(),
        supabase
            .from("qr_codes")
            .select("id", { count: "exact", head: true })
            .eq("business_id", businessId)
            .is("archived_at", null)
            // Review codes sit outside the Free plan's one
            // (20270311090000), so they do not count towards it here
            // either -- the number on screen has to be the number the
            // trigger is counting.
            .eq("reviews", false),
        businessHasPro(supabase, businessId),
        requestOrigin(),
        // What a follow poster can honestly promise today, so the
        // preview is the sheet that comes out of the printer.
        followPromises(businessId),
    ]);

    const location = Array.isArray(business?.business_locations)
        ? business.business_locations[0]
        : business?.business_locations;

    const previewLink = business?.slug ? `${origin}/businesses/${business.slug}` : origin;

    return {
        canManage: ["owner", "admin"].includes(membership.role),
        businessName: business?.name ?? "Your business",
        place: location?.region || location?.city,
        logoUrl: business?.logo_url,
        offers: offers ?? [],
        // The card being handed out: a poster by the door is the
        // strongest thing a business has for it.
        stampCard: stampCard ?? null,
        // A code can only be made once the business is live.
        isLive: business?.approval_status === "approved",
        codeCount: codeCount ?? 0,
        atFreeLimit: !hasPro && (codeCount ?? 0) >= 1,
        promises,
        // Without one there is nothing for a review poster to open, so
        // the target is not offered.
        reviewUrl: business?.google_review_url ?? null,
        // The colour the page already runs on, so a poster can start
        // as the place rather than as a stranger.
        bioAccent: business?.bio_accent ?? null,
        previewLink,
        previewSvg: await qrSvg(previewLink),
    };
}
