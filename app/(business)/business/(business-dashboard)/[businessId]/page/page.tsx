import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { YourPageLoading } from "@/components/dashboard-skeletons";
import { weekStarted } from "@/lib/this-week";
import { arrangement, bioAccent, noticeShowing } from "@/lib/bio-sections";
import { staticMapUrl } from "@/lib/static-map";
import { addressParts, directionsUrl } from "@/lib/address";
import { businessHasPro } from "@/lib/billing";
import { openingLabel, type HoursRow } from "@/lib/business-hours";
import { absoluteUrl } from "@/lib/site";
import { socialsOf } from "@/lib/social-links";
import { createClient } from "@/utils/supabase/server";
import { PageEditor } from "./page-editor";
import { Button } from "@/components/ui/button";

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

    if (!user) redirect(`/login?next=/business/${businessId}/page`);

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
            // Everything the real page draws, because the preview
            // beside the editor is the real page and not a sketch of
            // it (components/place-page.tsx).
            .select(
                `id, slug, name, approval_status, closed_at, is_sample, description,
                 logo_url, cover_image_url, category,
                 phone, whatsapp, website_url, menu_url, booking_url, google_review_url,
                 bio_notice, bio_notice_until, bio_accent, bio_tagline,
                 instagram_url, facebook_url, x_url, youtube_url, linkedin_url, tiktok_url,
                 business_locations ( address_line_1, address_line_2, city, region, postal_code, country_code, street_private, time_zone, latitude, longitude )`,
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
            .select("id, slug, title, discount, availability, expires_at")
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
            .select("id, storage_path, caption, sort_order, cover_position")
            .eq("business_id", businessId)
            .is("plan_paused_at", null)
            .order("sort_order"),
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

    // What the real page needs that the editor does not otherwise
    // care about. The preview draws components/place-page.tsx, so it
    // has to be handed the same things the route hands it.
    const addressLines = addressParts(business.business_locations?.[0] ?? null);
    const where = [location?.region, location?.city].filter(Boolean).join(", ");
    const previewPage = {
        ...business,
        hours: hourRows,
        photos: (photos ?? []) as {
            id: string;
            storage_path: string;
            caption: string | null;
            cover_position: number | null;
        }[],
    };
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
            note: business.bio_notice?.trim() || "One line for when something changes",
            empty: !noticeNow,
        },
        offers: {
            note: offerCount ? "Move it wherever it works best" : "Needs a live offer",
            edit: `${dashboard}/offers`,
            empty: offerCount === 0,
        },
        stampCard: {
            note: card ? "Start or open their card" : "Needs a stamp card",
            edit: `${dashboard}/stamp-card`,
            locked: hasPro ? undefined : "A stamp card comes with Pro",
            empty: !card,
        },
        links: {
            note: "The links you add below",
            empty: !links?.length,
        },
        booking: {
            note: business.booking_url ? "Opens your booking link" : "Needs a booking link",
            edit: `${dashboard}/edit`,
            empty: !business.booking_url,
        },
        menu: {
            note: business.menu_url ? "Opens your menu link" : "Needs a menu link",
            edit: `${dashboard}/edit`,
            empty: !business.menu_url,
        },
        hours: {
            note: hourRows.length ? "From your opening hours" : "Needs your opening hours",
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
            note: business.phone ? "Opens their phone" : "Needs a phone number",
            edit: `${dashboard}/edit`,
            editLabel: business.phone ? undefined : "Add in profile",
            empty: !business.phone,
        },
        whatsapp: {
            note: business.whatsapp ? "Opens a WhatsApp chat" : "Needs a WhatsApp number",
            edit: `${dashboard}/edit`,
            editLabel: business.whatsapp ? undefined : "Add in profile",
            empty: !business.whatsapp,
        },
        website: {
            note: business.website_url ? "Opens your own site" : "Needs a web address",
            edit: `${dashboard}/edit`,
            empty: !business.website_url,
        },
        review: {
            note: business.google_review_url ? "A nudge to review you" : "Needs a review link",
            edit: `${dashboard}/posters`,
            empty: !business.google_review_url,
        },
        photos: {
            note: photoCount ? "Your photos, six at a time" : "Needs at least one photo",
            // Mockup 149 sends them to Photos to add one, rather than
            // offering to edit a row that has nothing in it.
            editLabel: photoCount ? undefined : "Add some",
            edit: `${dashboard}/photos`,
            empty: photoCount === 0,
        },
        socials: {
            note: socialsOf(business).length ? "Instagram and the rest" : "Needs a social account",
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
        <div className="text-[#F4F0E6]">
            {/* Mockup 149's top: the name of the screen and one
                line saying what it is. The four paragraphs that were
                here explained the feature to somebody who had already
                found it. */}
            {/* Mockup 59's top: the name of the screen at 48, one
                line under it, and the way to see the real thing. */}
            {/* The heading and its line on the left, the one thing
                this screen offers on the right -- the shape every
                other page in the dashboard uses (Offers has "Drop an
                offer" here). It sat under the line before, which put
                a button between the words and the editor. */}
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="font-heading text-[32px] font-extrabold leading-[1.05] tracking-[-1px] lg:text-[48px]">
                        Your page
                    </h1>

                    <p className="mt-3 max-w-[874px] text-[17px] leading-[1.5] text-[#D9D4C8]">
                        One address for your Instagram bio, your posters and your tables.
                        Everything below is what people find on it.
                    </p>
                </div>

                <Button
                    variant="onInk"
                    className="shrink-0"
                    render={
                        <a
                            href={absoluteUrl(`/@${handle.handle}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                        />
                    }
                    nativeButton={false}
                >
                    View my page
                </Button>
            </header>

            <div className="mt-6">
                <PageEditor
                    businessId={businessId}
                    businessName={business.name}
                    bioUrl={absoluteUrl(`/@${handle.handle}`)}
                    bioLabel={`promotello.com/@${handle.handle}`}
                    initialSections={arrangement(sectionRows)}
                    rows={rows}
                    links={links ?? []}
                    notice={noticeNow ?? ""}
                    noticeUntil={business.bio_notice_until ?? ""}
                    accent={bioAccent(business.bio_accent)}
                    cover={(photos ?? [])[0] ?? null}
                    previewPage={previewPage}
                    previewOffers={offers ?? []}
                    previewCard={card}
                    previewAddress={addressLines}
                    previewDirections={directionsUrl(addressLines)}
                    previewMapUrl={staticMapUrl(location ?? { latitude: null, longitude: null })}
                    previewWhere={where}
                    previewPageUrl={absoluteUrl(`/@${handle.handle}`)}
                    previewHandle={handle.handle}
                    taps={taps}
                    linkTaps={linkTaps}
                />
            </div>
        </div>
    );
}

export default function BioPage({ params }: PageProps) {
    return (
        <Suspense fallback={<YourPageLoading />}>
            <BioContent params={params} />
        </Suspense>
    );
}
