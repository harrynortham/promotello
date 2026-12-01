import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { FormPageLoading } from "@/components/dashboard-skeletons";
import { weekStarted } from "@/lib/this-week";
import { arrangement, bioAccent, noticeShowing } from "@/lib/bio-sections";
import { businessHasPro } from "@/lib/billing";
import { openingLabel, type HoursRow } from "@/lib/business-hours";
import { absoluteUrl } from "@/lib/site";
import { socialsOf } from "@/lib/social-links";
import { createClient } from "@/utils/supabase/server";
import { PageEditor } from "./page-editor";

type PageProps = { params: Promise<{ businessId: string }> };

export const metadata = { title: "Your page" };

// Arranging the page at /@theirhandle.
//
// Every row says what it will actually put on the page -- "2 offers",
// "Nothing yet" -- because a list of section names tells a business
// nothing about what their link looks like, and this is the only screen
// where the answer matters.

async function BioContent({ params }: PageProps) {
    await connection();

    const { businessId } = await params;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const [
        { data: membership },
        { data: business },
        { data: handle },
        { data: sectionRows },
        { data: links },
        { data: offers },
        { data: cards },
        { data: hours },
        { data: photos },
        { data: tapRows },
        hasPro,
    ] = await Promise.all([
        supabase
            .from("business_members")
            .select("role")
            .eq("business_id", businessId)
            .eq("user_id", user.id)
            .single(),
        supabase
            .from("businesses")
            .select(
                `name, phone, whatsapp, website_url, menu_url, booking_url, google_review_url,
                 bio_notice, bio_notice_until, bio_accent,
                 instagram_url, facebook_url, x_url, youtube_url, linkedin_url, tiktok_url,
                 business_locations ( address_line_1, city, postal_code )`,
            )
            .eq("id", businessId)
            .single(),
        supabase
            .from("business_handles")
            .select("handle")
            .eq("business_id", businessId)
            .eq("is_current", true)
            .maybeSingle(),
        supabase
            .from("bio_sections")
            .select("kind, position, enabled")
            .eq("business_id", businessId)
            .order("position"),
        supabase
            .from("bio_links")
            .select("id, label, url")
            .eq("business_id", businessId)
            .order("position"),
        supabase
            .from("offers")
            .select("id")
            .eq("business_id", businessId)
            .eq("approval_status", "approved")
            .is("plan_paused_at", null),
        supabase
            .from("stamp_card_programs")
            .select("id, stamps_required, reward")
            .eq("business_id", businessId)
            .eq("is_active", true)
            .is("closed_at", null)
            .limit(1),
        supabase
            .from("business_hours")
            .select("day_of_week, is_closed, opens_at, closes_at")
            .eq("business_id", businessId),
        supabase
            .from("business_photos")
            .select("id")
            .eq("business_id", businessId)
            .is("plan_paused_at", null),
        // This week, Monday morning in London to now -- the week the
        // business is living in, not a rolling thirty days. Read from
        // the rows rather than through bio_tap_counts(since_days),
        // which counts backwards from this moment and would quietly
        // include last Tuesday on a Tuesday.
        supabase
            .from("bio_taps")
            .select("kind, link_id")
            .eq("business_id", businessId)
            .gte("tapped_at", weekStarted().toISOString()),
        businessHasPro(supabase, businessId),
    ]);

    if (!membership || !["owner", "admin"].includes(membership.role) || !business) notFound();
    if (!handle) notFound();

    const card = cards?.[0] ?? null;
    const location = business.business_locations?.[0] ?? null;
    const hourRows = (hours ?? []) as HoursRow[];
    const offerCount = offers?.length ?? 0;
    const photoCount = photos?.length ?? 0;

    const dashboard = `/business/${businessId}`;
    const nothing = "Nothing yet — it stays hidden until there is";

    // What each row will show, in the words they would recognise, and
    // where the thing behind it is edited.
    // `empty` is what the page itself would do with this section: a
    // row with nothing behind it is not drawn out there, so the
    // preview must not draw it either or it is showing a different
    // page from the one they are arranging.
    const noticeNow = noticeShowing(business.bio_notice, business.bio_notice_until);

    const rows: Record<string, { note: string; edit?: string; editLabel?: string; locked?: string; empty?: boolean }> = {
        notice: {
            note: business.bio_notice?.trim() || "Nothing at the moment",
            empty: !noticeNow,
        },
        offers: {
            note: offerCount
                ? `${offerCount} live, newest 3 shown`
                : "No live offers — it stays hidden until there is one",
            edit: `${dashboard}/offers`,
            empty: offerCount === 0,
        },
        stampCard: {
            note: card ? `${card.stamps_required} stamps for ${card.reward.toLowerCase()}` : nothing,
            edit: `${dashboard}/stamp-card`,
            locked: hasPro ? undefined : "A stamp card comes with Pro",
            empty: !card,
        },
        links: {
            note: links?.length ? `${links.length} of your own` : "None yet — add one below",
            empty: !links?.length,
        },
        booking: {
            note: business.booking_url || nothing,
            edit: `${dashboard}/edit`,
            empty: !business.booking_url,
        },
        menu: {
            note: business.menu_url || nothing,
            edit: `${dashboard}/edit`,
            empty: !business.menu_url,
        },
        hours: {
            note: hourRows.length ? `Shows "${openingLabel(hourRows)}"` : nothing,
            edit: `${dashboard}/hours`,
            empty: hourRows.length === 0,
        },
        find_us: {
            note: location
                ? [location.address_line_1, location.city, location.postal_code]
                      .filter(Boolean)
                      .join(", ")
                : nothing,
            edit: `${dashboard}/address`,
            empty: !location,
        },
        // Both numbers are edited on Business profile now, so the
        // row points there rather than at a field on this screen.
        // Mockup 149: "Needs a phone number" / "Add in profile".
        call: {
            note: business.phone || "Needs a phone number",
            edit: `${dashboard}/edit`,
            editLabel: business.phone ? undefined : "Add in profile",
            empty: !business.phone,
        },
        whatsapp: {
            note: business.whatsapp || "Needs a WhatsApp number",
            edit: `${dashboard}/edit`,
            editLabel: business.whatsapp ? undefined : "Add in profile",
            empty: !business.whatsapp,
        },
        website: {
            note: business.website_url || nothing,
            edit: `${dashboard}/edit`,
            empty: !business.website_url,
        },
        review: {
            note: business.google_review_url || nothing,
            edit: `${dashboard}/posters`,
            empty: !business.google_review_url,
        },
        photos: {
            note: photoCount ? `${photoCount} photos, first 6 shown` : nothing,
            edit: `${dashboard}/photos`,
            empty: photoCount === 0,
        },
        socials: {
            note: socialsOf(business).length
                ? `${socialsOf(business).length} accounts`
                : nothing,
            edit: `${dashboard}/edit`,
            empty: socialsOf(business).length === 0,
        },
    };

    // One count per section, and one per link of their own. A row
    // with no taps this week is left out of both, so the editor can
    // tell "none yet" from "none".
    const taps: Record<string, number> = {};
    const linkTaps: Record<string, number> = {};

    for (const row of tapRows ?? []) {
        taps[row.kind] = (taps[row.kind] ?? 0) + 1;
        if (row.link_id) linkTaps[row.link_id] = (linkTaps[row.link_id] ?? 0) + 1;
    }

    return (
        // No container of its own: the dashboard layout already sets
        // the width and the padding, and wrapping it again made this
        // page narrower than every other one.
        <div className="text-brand-ink">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">
                        Your page
                    </p>
                    <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                        One link for your Instagram bio
                    </h1>
                    <p className="mt-3 max-w-2xl text-brand-ink/65">
                        Instagram gives you one link. This is the one to use: your offers, your
                        stamp card, your hours, your menu and anything else worth a row, all on a
                        page you arrange yourself. Change it here and it changes everywhere you
                        have put the link.
                    </p>
                    <p className="mt-3 max-w-2xl text-brand-ink/65">
                        Every row counts what people tap, so you can see what they actually came
                        for — and move it to the top.
                    </p>
                </div>
            </div>

            <div className="mt-8">
                <PageEditor
                    businessId={businessId}
                    businessName={business.name}
                    bioUrl={absoluteUrl(`/@${handle.handle}`)}
                    initialSections={arrangement(sectionRows)}
                    rows={rows}
                    links={links ?? []}
                    notice={noticeNow ?? ""}
                    noticeUntil={business.bio_notice_until ?? ""}
                    accent={bioAccent(business.bio_accent)}
                    taps={taps}
                    linkTaps={linkTaps}
                />
            </div>
        </div>
    );
}

export default function BioPage({ params }: PageProps) {
    return (
        <Suspense fallback={<FormPageLoading back fields={8} eyebrow={false} />}>
            <BioContent params={params} />
        </Suspense>
    );
}
