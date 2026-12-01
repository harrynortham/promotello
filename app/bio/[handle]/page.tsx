import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import {
    FiBookOpen,
    FiCalendar,
    FiGift,
    FiGlobe,
    FiLink,
    FiMessageCircle,
    FiPhone,
    FiStar,
    FiTag,
} from "react-icons/fi";

import { SubmitButton } from "@/components/submit-button";
import { claimPreview } from "@/app/(business)/business/preview/[token]/actions";
import { ExampleBadge } from "@/components/example-badge";
import { PageViewTracker } from "@/components/page-view-tracker";
import { BusinessClosedNotice } from "@/components/closed-notice";
import { ScannedNote } from "@/components/scanned-note";
import { PlaceOfferBox } from "@/components/place-offer-box";
import { PlaceStampCardBox } from "@/components/place-stamp-card-box";
import { PlacePageHeader } from "@/components/place-page-header";
import { FollowButton } from "@/components/follow-button";
import { FindUsBlock } from "@/components/shop-blocks";
import { BioPhotos } from "@/components/bio-photos";
import { BioTap } from "@/components/bio-tap";
import { SocialLinks } from "@/components/social-links";
import { addressParts, directionsUrl } from "@/lib/address";
import { cardLine } from "@/lib/stamp-card-state";
import { DEFAULT_STAMPS, readStarterRow } from "@/lib/starter";
import { absoluteUrl, siteName, truncate } from "@/lib/site";
import { previewLink } from "@/lib/previews";
import { handlePath, offerPath } from "@/lib/slugs";
import { worthIndexing } from "@/lib/indexing";
import { businessJsonLd, breadcrumbJsonLd } from "@/lib/business-schema";
import { getLiveCities } from "@/lib/cities";
import { socialsOf } from "@/lib/social-links";
import {
    BIO_DEFAULT_ACCENT,
    arrangement,
    bioAccent,
    noticeShowing,
    offersPinned,
    waUrl,
    type BioKind,
} from "@/lib/bio-sections";
import { openingLabel, type HoursRow } from "@/lib/business-hours";
import { createClient } from "@/utils/supabase/server";

// The page a business puts in its Instagram bio.
//
// Served at /@theirhandle by a rewrite in proxy.ts, because a folder
// called "@..." in app/ is a parallel route slot rather than a path.
//
// It is not the business page with the furniture taken off. Somebody
// arriving here came from a bio on a phone, has one thumb and about
// four seconds, and wants one of five things: what's on, the card, the
// menu, a table, or the way there. So it is a column of buttons in that
// order, and nothing else — no directory, no search, no other
// businesses, nothing of ours above theirs.
//
// Which is the whole bargain. A business swaps its bio link for this
// one because this one is better for them than what was there, and
// their followers arrive on Promotello as a side effect. The moment it
// reads as our page with their name on it, they take it down.

type PageProps = {
    params: Promise<{ handle: string }>;
    // ?c=<token> is the one-tap claim, for a business we messaged on
    // purpose. The token is the proof, exactly as it is in the preview
    // link -- this is the same secret on an address that reads as
    // theirs, because nobody opens a /business/preview/... URL from a
    // DM (20270315090000).
    searchParams?: Promise<{ c?: string; error?: string; ended?: string }>;
};

type BioBusiness = {
    id: string;
    slug: string;
    name: string;
    approval_status: string;
    closed_at: string | null;
    is_sample: boolean | null;
    description: string | null;
    logo_url: string | null;
    cover_image_url: string | null;
    category: string;
    website_url: string | null;
    menu_url: string | null;
    booking_url: string | null;
    phone: string | null;
    whatsapp: string | null;
    bio_notice: string | null;
    bio_notice_until: string | null;
    bio_accent: string | null;
    google_review_url: string | null;
    instagram_url: string | null;
    facebook_url: string | null;
    x_url: string | null;
    youtube_url: string | null;
    linkedin_url: string | null;
    tiktok_url: string | null;
    business_locations: {
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        region: string | null;
        postal_code: string | null;
        country_code: string | null;
    }[];
};

async function findByHandle(handle: string) {
    const supabase = await createClient();

    const { data: row } = await supabase
        .from("business_handles")
        .select("business_id, is_current, handle")
        .eq("handle", handle.toLowerCase())
        .maybeSingle();

    if (!row) return { business: null, movedTo: null };

    // RLS decides whether this business is anybody's to see. A handle
    // for a page that is not public resolves to nothing, exactly as the
    // business page would.
    const { data: business } = await supabase
        .from("businesses")
        .select(
            `
                id, slug, name, approval_status, is_sample, description, logo_url, cover_image_url, category,
                closed_at,
                contact_email,
                website_url, menu_url, booking_url, phone,
                whatsapp, bio_notice, bio_notice_until, bio_accent, google_review_url,
                instagram_url, facebook_url, x_url, youtube_url, linkedin_url, tiktok_url,
                business_locations (
                    address_line_1, address_line_2, city, region, postal_code, country_code
                )
            `,
        )
        .eq("id", row.business_id)
        .maybeSingle();

    if (!business) return { business: null, movedTo: null };

    if (!row.is_current) {
        // They changed their handle. The old one keeps working, which is
        // the point of keeping it, and sends people to the new address
        // so the one in circulation slowly becomes the right one.
        const { data: current } = await supabase
            .from("business_handles")
            .select("handle")
            .eq("business_id", row.business_id)
            .eq("is_current", true)
            .maybeSingle();

        return { business: business as BioBusiness, movedTo: current?.handle ?? null };
    }

    return { business: business as BioBusiness, movedTo: null };
}

import { stillRunning } from "@/lib/offers";
import { businessHasPro } from "@/lib/billing";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    await connection();

    const { handle } = await params;
    const { business } = await findByHandle(handle);

    if (!business) return { title: "Not found", robots: { index: false } };

    const location = business.business_locations?.[0] ?? null;

    // "Harbour Grind, Clifton, Bristol": the area and the city people
    // search for. The address is not in the URL any more, so the title
    // is where it has to be.
    const where = [location?.region, location?.city]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");
    const place = location?.city ? ` in ${location.city}` : "";

    // A page published before it was claimed has no offers and no card
    // and cannot have, so neither the title nor the description may
    // promise either (20270307090000).
    const unclaimed = business.approval_status !== "approved";

    const description = truncate(
        business.description ||
            (unclaimed
                ? `${business.name} is a ${business.category.toLowerCase()} business${place}, on ${siteName}. Is it yours? Claim the page free.`
                : `${business.name} is a ${business.category.toLowerCase()} business${place}. See their latest offers and opening hours on ${siteName}.`),
    );

    const path = handlePath(handle);

    return {
        title: where
            ? unclaimed
                ? `${business.name}, ${where}`
                : `${business.name}, ${where}: offers and stamp card`
            : business.name,
        description,
        // This page, not the old address. It is the business's one page
        // now and the other one redirects here.
        alternates: { canonical: absoluteUrl(path) },
        // A demo listing never appears in search. Nor does a page we
        // built that nobody has claimed: it works for anyone we send
        // the link to and it is not ours to advertise (lib/indexing.ts).
        // follow stays on either way, because the links off it are real.
        robots: business.is_sample
            ? { index: false, follow: false }
            : worthIndexing({ unclaimed })
                ? undefined
                : { index: false, follow: true },
        openGraph: {
            type: "website",
            url: path,
            title: business.name,
            description,
            // No image named here: naming one overrides the
            // opengraph-image route beside this file.
        },
    };
}

// The link we sent them. One button, because the person reading it was
// written to by name and has already been asked -- the form beside this
// one is for a stranger who found the page, and asking somebody twice
// is how you lose them on a phone.
// Named, because calling Date.now() straight from a render is an
// impure call and the linter says so.
// Mockup 144's two columns: the left tells you about the place, the
// right is what you can do there. Every kind is in exactly one, so
// nothing is hidden or doubled between the sizes.
const LEFT_ON_DESKTOP = new Set<BioKind>(["notice", "hours", "find_us", "socials"]);

function rightNow() {
    return Date.now();
}

function offerLabel(expires: string | null, now: number) {
    if (!expires) return "On right now";

    const ends = new Date(`${expires}T12:00:00Z`);
    if (Number.isNaN(ends.getTime())) return "On right now";

    const days = Math.round((ends.getTime() - now) / 86_400_000);
    if (days < 0) return "On right now";

    // Within the week it is a day name, which is how somebody standing
    // in the street would say it. Beyond that it is a date.
    const when =
        days <= 6
            ? ends.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Europe/London" })
            : ends.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });

    return `On right now · ends ${when}`;
}

type BioOffer = {
    id: string;
    slug: string;
    title: string;
    discount: string;
    // The line availabilityLine() builds: when it can be used, and who
    // for. The terms line under the headline.
    availability: string | null;
    // For the label on the box: mockup 142 writes "On right now ·
    // ends Sunday", and Sunday has to be the real last day.
    expires_at: string | null;
};
type BioCard = { id: string; stamps_required: number; reward: string };
type BioLink = { id: string; label: string; url: string };
type BioPhoto = { id: string; storage_path: string; caption: string | null };

// The business plus the two lists that live in their own tables. Block
// takes this rather than reaching for them itself, so it can stay a
// plain switch over kinds.
type BioPage = BioBusiness & { hours: HoursRow[]; photos: BioPhoto[] };

// One kind of block. Everything optional, and everything able to render
// nothing: a business can switch a section on and have nothing to put
// in it yet, and that must be a quiet absence rather than an empty
// heading or a row that goes nowhere.
function Block({
    kind,
    business,
    offers,
    card,
    cardClosedToNewMembers,
    held,
    links,
    directions,
    addressLine,
    notice,
    noticeUntil,
    now,
    accent,
    onward,
}: {
    kind: BioKind;
    business: BioPage;
    offers: BioOffer[];
    card: BioCard | null;
    cardClosedToNewMembers: boolean;
    // The visitor's own card, when they hold one.
    held: { id: string; stamps: number } | null;
    links: BioLink[];
    directions: string | null;
    addressLine: string;
    notice: string | null;
    noticeUntil: string | null;
    // Read once where the data is loaded, not during render.
    now: number;
    accent: string;
    onward: (path: string) => string;
}) {
    switch (kind) {
        case "notice":
            // Mockup 142: plain words between the thin lines, with the
            // day it comes down. Not a tinted box -- colour on this
            // page is the offer and the stamp card, nothing else.
            return notice ? (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        {noticeUntil ? `Notice · until ${noticeUntil}` : "Notice"}
                    </span>
                    <span className="text-[16px] leading-[1.45] text-[#151412]">{notice}</span>
                </section>
            ) : null;

        case "offers":
            // Mockup 142's second phone: one plain line rather than an
            // empty box, and the stamp card moves up behind it.
            if (offers.length === 0) {
                return (
                    <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                        <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                            Offers
                        </span>
                        <span className="text-[16px] leading-[1.45] text-[#4F4A42]">
                            Nothing on right now. Follow and you&apos;ll hear the moment something
                            drops.
                        </span>
                    </section>
                );
            }

            // Mockup 142: the first live offer is the big colour box,
            // the rest are the slim one. One thing to look at rather
            // than four things shouting.
            return (
                <section className="flex flex-col gap-2.5">
                    {offers.map((offer, index) => (
                        <BioTap key={offer.id} businessId={business.id} kind="offers">
                            <PlaceOfferBox
                                accent={accent}
                                label={offerLabel(offer.expires_at, now)}
                                title={offer.discount}
                                terms={offer.availability}
                                href={onward(offerPath(offer))}
                                slim={index > 0}
                            />
                        </BioTap>
                    ))}
                </section>
            );

        case "stamp_card":
            // Mockup 142's three states. Somebody holding a card is
            // shown theirs and never offered a second; somebody new is
            // invited to start one. A card closed to new members is
            // still shown and still says what it is worth, with the
            // reason in place of the button: somebody who scanned its
            // poster is owed an explanation, not a gap where the card
            // was.
            if (!card) return null;

            return (
                <BioTap businessId={business.id} kind="stamp_card">
                    <PlaceStampCardBox
                        accent={accent}
                        headline={card.reward}
                        blurb="Collect a stamp every visit. No app to download."
                        stampsRequired={card.stamps_required}
                        state={
                            held
                                ? held.stamps >= card.stamps_required
                                    ? { kind: "ready", href: onward(`/card/${held.id}`) }
                                    : {
                                          kind: "holding",
                                          stamps: held.stamps,
                                          href: onward(`/card/${held.id}`),
                                      }
                                : cardClosedToNewMembers
                                    ? { kind: "closed" }
                                    : { kind: "new", href: onward(`/join/${card.id}`) }
                        }
                    />
                </BioTap>
            );

        case "links":
            return (
                <>
                    {links.map((link) => (
                        <Action
                            key={link.id}
                            href={link.url}
                            icon={FiLink}
                            label={link.label}
                            external
                            accent={accent}
                            businessId={business.id}
                            tap="links"
                            linkId={link.id}
                        />
                    ))}
                </>
            );

        case "booking":
            return business.booking_url ? (
                <Action
                    href={business.booking_url}
                    icon={FiCalendar}
                    label="Book with us"
                    external
                    accent={accent}
                    businessId={business.id}
                    tap="booking"
                />
            ) : null;

        case "menu":
            return business.menu_url ? (
                <Action
                    href={business.menu_url}
                    icon={FiBookOpen}
                    label="See the menu"
                    external
                    accent={accent}
                    businessId={business.id}
                    tap="menu"
                />
            ) : null;

        case "hours":
            // The table the header's badge is the summary of, and the
            // address with it: both answer "can I go, and where".
            return business.hours.length > 0 || addressLine ? (
                <BioTap businessId={business.id} kind="hours">
                    <FindUsBlock
                        address={addressLine || null}
                        directions={directions}
                        hours={business.hours}
                        openLabel={business.hours.length > 0 ? openingLabel(business.hours) : null}
                    />
                </BioTap>
            ) : null;

        case "find_us":
            // Nothing of its own: the Find us block carries the address
            // and the directions, and a row saying the same thing above
            // it is the page telling you twice.
            return null;

        case "call":
            return business.phone ? (
                <Action
                    href={`tel:${business.phone.replace(/\s+/g, "")}`}
                    icon={FiPhone}
                    label="Call us"
                    note={business.phone}
                    external
                    accent={accent}
                    businessId={business.id}
                    tap="call"
                />
            ) : null;

        case "whatsapp": {
            const wa = business.whatsapp ? waUrl(business.whatsapp) : null;

            return wa ? (
                <Action
                    href={wa}
                    icon={FiMessageCircle}
                    label="Message us on WhatsApp"
                    external
                    accent={accent}
                    businessId={business.id}
                    tap="whatsapp"
                />
            ) : null;
        }

        case "website":
            return business.website_url ? (
                <Action
                    href={business.website_url}
                    icon={FiGlobe}
                    label="Our website"
                    external
                    accent={accent}
                    businessId={business.id}
                    tap="website"
                />
            ) : null;

        case "review":
            return business.google_review_url ? (
                <Action
                    href={business.google_review_url}
                    icon={FiStar}
                    label="Leave us a review"
                    note="It takes a minute and it helps a lot"
                    external
                    accent={accent}
                    businessId={business.id}
                    tap="review"
                />
            ) : null;

        case "photos":
            // Mockup 142: three across, square, 14px corners. No photo
            // is treated differently from the others.
            return business.photos && business.photos.length > 0 ? (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        Photos
                    </span>
                    <BioPhotos photos={business.photos} businessName={business.name} />
                </section>
            ) : null;

        case "socials":
            return socialsOf(business).length > 0 ? (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        Follow along
                    </span>
                    <SocialLinks business={business} businessName={business.name} />
                </section>
            ) : null;
    }
}


// What we drew up for them, marked as what it is. Never shown without
// the token: an example offer on a page for a real café is something
// somebody can walk in and ask for.
//
// Two rows in the same shape as Find us and Our website, because this
// is a page of rows and an example that arrives as a slab of its own
// reads as an advert dropped into one. The offer is here in words.
// The card is not drawn: it is a card, it wants a phone around it, and
// the preview page already puts it in one.
function Examples({
    offer,
    reward,
    stamps,
    customerView,
}: {
    offer: string | null;
    reward: string | null;
    stamps: number;
    // The preview page, which shows each of these the way somebody
    // browsing the directory meets it.
    customerView: string;
}) {
    if (!offer && !reward) return null;

    return (
        <section className="rounded-2xl border border-brand-ink/10 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-ink/55">
                    What your page could carry
                </p>
                <ExampleBadge />
            </div>

            <div className="mt-4 flex flex-col gap-3">
                {offer && (
                    <Action
                        href={`${customerView}#offer`}
                        icon={FiTag}
                        label="Your offer"
                        note={offer}
                    />
                )}

                {reward && (
                    <Action
                        href={`${customerView}#card`}
                        icon={FiGift}
                        label="Your stamp card"
                        note={cardLine(stamps, reward)}
                    />
                )}
            </div>

            <p className="mt-4 text-sm leading-6 text-brand-ink/65">
                Examples, not promises — we wrote them to show you the shape of it. Claim the page
                and the words are yours.
            </p>
        </section>
    );
}

function OneTap({
    token,
    businessName,
    error,
}: {
    token: string;
    businessName: string;
    error: string | null;
}) {
    return (
        <section className="rounded-2xl border border-brand-accent-text/25 bg-brand-accent/[0.04] p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-accent-text">
                Your page
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">
                This one is yours, {businessName}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-brand-ink/75">
                We built it for you. Claim it and it&apos;s yours to change — your photos, your
                words, an offer people claim on their phone. Free to claim and free to keep.
            </p>

            {error && (
                <p className="mt-4 rounded-lg bg-white px-3 py-2 text-sm text-red-700">{error}</p>
            )}

            <form action={claimPreview} className="mt-5">
                <input type="hidden" name="token" value={token} />
                <input type="hidden" name="name" value={businessName} />

                <SubmitButton pendingLabel="Claiming…" className="h-12 w-full text-base">
                    Claim {businessName}
                </SubmitButton>
            </form>

            <p className="mt-3 text-xs text-brand-ink/60">
                Not your business? Nothing happens until you press it.
            </p>
        </section>
    );
}

function Action({
    href,
    icon: Icon,
    label,
    note,
    external = false,
    lead = false,
    accent = BIO_DEFAULT_ACCENT,
    businessId,
    tap,
    linkId,
}: {
    href: string;
    icon: typeof FiGift;
    label: string;
    note?: string | null;
    external?: boolean;
    lead?: boolean;
    // Given on a bio row, left off everywhere else: the same component
    // draws the rows on the claim panel, and those are not taps.
    businessId?: string;
    tap?: string;
    linkId?: string;
    accent?: string;
}) {
    // Mockup 142: a row, not a card. The list sits on the cream with
    // the thin line above it, and the only colour on this page is the
    // offer and the stamp card.
    const className =
        "flex min-h-[52px] items-center justify-between gap-2.5 text-[17px] font-semibold text-[#151412] no-underline";

    const inside = (
        <>
            <span className="flex min-w-0 items-center gap-2.5">
                <Icon aria-hidden="true" className="size-[18px] shrink-0 text-[#4F4A42]" />
                <span className="truncate">{label}</span>
            </span>

            {note && (
                <span className="flex flex-none items-center gap-1.5 text-[14px] font-medium text-[#4F4A42]">
                    {note}
                </span>
            )}
        </>
    );

    const row = external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
            {inside}
        </a>
    ) : (
        <Link href={href} className={className}>
            {inside}
        </Link>
    );

    // Every row keeps the tap tracking it had.
    return tap && businessId ? (
        <BioTap businessId={businessId} kind={tap} linkId={linkId}>
            {row}
        </BioTap>
    ) : (
        row
    );
}

// A shell that prerenders, and the page inside it that cannot: the
// handle is looked up on every request and the offers are read live.
// Same shape as the business page, and the reason for it is the same —
// without the boundary the whole route bails out of prerendering and
// Next says so on every request.
export default function BioPage({ params, searchParams }: PageProps) {
    return (
        <Suspense fallback={<Loading />}>
            <BioContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}

function Loading() {
    return (
        <main className="min-h-screen bg-brand-paper">
            <div className="mx-auto w-full max-w-lg px-5 py-10" role="status" aria-label="Loading">
                <div className="mx-auto size-20 animate-pulse rounded-2xl bg-brand-ink/10" />
                <div className="mx-auto mt-4 h-7 w-48 animate-pulse rounded bg-brand-ink/10" />
                <div className="mt-8 space-y-3">
                    {[0, 1, 2].map((row) => (
                        <div key={row} className="h-16 animate-pulse rounded-2xl bg-brand-ink/10" />
                    ))}
                </div>
            </div>
        </main>
    );
}

async function BioContent({ params, searchParams }: PageProps) {
    await connection();

    const { handle } = await params;
    const { c: offeredToken, error: claimError, ended: endedReason } = (await searchParams) ?? {};
    const { business, movedTo } = await findByHandle(handle);

    if (!business) notFound();

    if (movedTo) redirect(`/@${movedTo}`);

    // The shop has gone, and its posters have not. The row is still
    // readable so customers' cards and vouchers keep naming it, and the
    // page says what happened instead of carrying on as though it is
    // open. The old shop page did this; this one is that page now.
    if (business.closed_at) {
        return <BusinessClosedNotice name={business.name} />;
    }

    const supabase = await createClient();
    const today = new Date().toISOString().slice(0, 10);

    const [
        { data: offers },
        { data: cards },
        { data: sectionRows },
        { data: links },
        { data: hours },
        { data: photos },
    ] = await Promise.all([
        supabase
            .from("offers")
            .select("id, slug, title, discount, availability, expires_at")
            .eq("business_id", business.id)
            .eq("approval_status", "approved")
            .or(stillRunning(today))
            .is("plan_paused_at", null)
            .order("created_at", { ascending: false })
            .limit(3),
        supabase
            .from("stamp_card_programs")
            .select("id, stamps_required, reward")
            .eq("business_id", business.id)
            .eq("is_active", true)
            .is("closed_at", null)
            .limit(1),
        // How they have arranged it. No rows at all is the ordinary
        // case and means the default order, not an empty page.
        supabase
            .from("bio_sections")
            .select("kind, position, enabled")
            .eq("business_id", business.id)
            .order("position"),
        supabase
            .from("bio_links")
            .select("id, label, url")
            .eq("business_id", business.id)
            .eq("enabled", true)
            .order("position"),
        supabase
            .from("business_hours")
            .select("day_of_week, is_closed, opens_at, closes_at")
            .eq("business_id", business.id),
        supabase
            .from("business_photos")
            .select("id, storage_path, caption, sort_order")
            .eq("business_id", business.id)
            .is("plan_paused_at", null)
            .order("sort_order")
            .limit(6),
    ]);

    const {
        data: { user: viewer },
    } = await supabase.auth.getUser();

    const { data: follow } = viewer
        ? await supabase
              .from("business_followers")
              .select("business_id")
              .eq("business_id", business.id)
              .eq("user_id", viewer.id)
              .maybeSingle()
        : { data: null };

    // A live offer sits at the top whatever the saved order says.
    // The editor's row promises this ("always shown first when you
    // have one"), so the page has to keep the promise.
    const sections = offersPinned(arrangement(sectionRows), (offers ?? []).length > 0);
    const accent = bioAccent(business.bio_accent);
    const now = rightNow();
    const shown = sections.filter((section) => section.enabled);
    // The order prop is what puts a phone's single column back into
    // the business's order, now that the two desktop piles are
    // display:contents below the breakpoint. Above it the piles are
    // flex items again and this does nothing.
    const blockFor = (section: (typeof shown)[number]) => (
        <div
            key={section.kind}
            // A flex item of the one column on a phone, carrying the
            // business's order. Above the breakpoint it is
            // display:contents and the block inside becomes the pile's
            // own item, already in the right order.
            className="flex flex-col lg:contents"
            style={{ order: shown.indexOf(section) }}
        >
        <Block
            kind={section.kind}
            business={page}
            offers={offers ?? []}
            card={card}
            cardClosedToNewMembers={cardClosedToNewMembers}
            held={held}
            links={links ?? []}
            directions={directions}
            addressLine={lines.join(", ")}
            notice={notice}
            noticeUntil={noticeUntil}
            now={now}
            accent={accent}
            onward={onward}
        />
        </div>
    );
    const justJoined =
        !business.description && (offers ?? []).length === 0 && !cards?.[0];
    const notice = noticeShowing(business.bio_notice, business.bio_notice_until, new Date(now));
    // The day it comes down, as somebody would say it: a weekday
    // within the week, a date beyond it.
    const noticeUntil = (() => {
        if (!notice || !business.bio_notice_until) return null;

        const ends = new Date(`${business.bio_notice_until}T12:00:00Z`);
        if (Number.isNaN(ends.getTime())) return null;

        const days = Math.round((ends.getTime() - now) / 86_400_000);

        return days <= 6
            ? ends.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Europe/London" })
            : ends.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });
    })();

    const location = business.business_locations?.[0] ?? null;
    const lines = addressParts(location);
    const directions = directionsUrl(lines);
    const where = [location?.region, location?.city]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");
    const card = cards?.[0] ?? null;
    // On Free the card keeps its holders and takes nobody new. The
    // poster for it is still in a window, so the page says so rather
    // than showing a way in that would refuse them.
    const cardClosedToNewMembers =
        Boolean(card) && !(await businessHasPro(supabase, business.id).catch(() => true));

    // Whether this visitor already holds one. Mockup 142's three
    // states turn on this: somebody new is invited to start a card,
    // somebody holding one is shown theirs, and nobody is ever
    // offered a second.
    const { data: held } = viewer && card
        ? await supabase
            .from("stamp_cards")
            .select("id, stamps, finished_at")
            .eq("program_id", card.id)
            .eq("user_id", viewer.id)
            .is("finished_at", null)
            .maybeSingle()
        : { data: null };
    // Shaped once here so Block can stay a plain switch over kinds.
    const page = { ...business, hours: hours ?? [], photos: photos ?? [] };

    // What a search engine reads. This page is the business's page
    // now, so the LocalBusiness record belongs here rather than on the
    // address that redirects to it. Never on a demo listing or an
    // unclaimed page: both are noindex, and marking up a page we ask
    // nobody to find is telling Google about a business that has not
    // agreed to be told about.
    const indexed =
        !business.is_sample &&
        worthIndexing({ unclaimed: business.approval_status !== "approved" });
    const pageUrl = absoluteUrl(handlePath(handle));
    const cityPage = location?.city
        ? ((await getLiveCities()).find((city) => city.name === location.city) ?? null)
        : null;

    const schema = indexed
        ? [
              businessJsonLd({
                  business,
                  location,
                  hours: hours ?? [],
                  offers: (offers ?? []).map((offer) => ({
                      title: offer.title,
                      description: null,
                      expires_at: null,
                      path: offerPath(offer),
                  })),
                  pageUrl,
              }),
              breadcrumbJsonLd({ businessName: business.name, pageUrl, city: cityPage }),
          ]
        : [];

    // A page nobody has claimed, which is the one we send a business to
    // from an Instagram message. Everybody else arrives here from a bio
    // that only exists once somebody has claimed it, so on an unclaimed
    // page the owner is the likeliest reader by a distance — and there
    // are no offers to push down, because an unclaimed page cannot have
    // any (20270307090000).
    const unclaimed = business.approval_status !== "approved";

    // Only a token that actually claims this business, and only while
    // it still would. Anything else gets the ordinary panel, which asks
    // rather than hands anything over.
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // One call does both: a row back means the token claims this
    // business, and it is also the offer and card we drew up for them.
    const { data: exampleRows } =
        unclaimed && offeredToken && uuid.test(offeredToken)
            ? await supabase.rpc("preview_examples", {
                requested_business_id: business.id,
                candidate: offeredToken,
            })
            : { data: null };

    const examples = readStarterRow(exampleRows);
    const tokenClaims = Boolean(
        exampleRows && (Array.isArray(exampleRows) ? exampleRows.length > 0 : true),
    );
    // Every link out carries where it came from, so the business can be
    // told whether its bio is worth the slot it takes up.
    const onward = (path: string) => `${path}?ref=bio`;

    return (
        <main className="min-h-screen bg-brand-paper pb-16 text-brand-ink">
            <PageViewTracker businessId={business.id} source="bio" />

            {schema.map((entry, index) => (
                <script
                    key={index}
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }}
                />
            ))}

            <div className="mx-auto w-full max-w-lg px-5 lg:max-w-[1040px] lg:px-8">
                {/* Somebody scanned a poster for something that has
                    gone. The reason rides in on the address from
                    proxy.ts, and this is where it gets answered -- the
                    shop page moved to /@handle and left the note behind
                    on the old one, so a scan arrived and nothing said
                    anything. They are standing in the shop. */}
                {endedReason && (
                    <div className="mt-5">
                        <ScannedNote reason={endedReason} businessName={business.name} />
                    </div>
                )}

                {/* No banner. Mockups 142 to 144 open on cream with
                    the logo and the name; photos appear only in the
                    photos section, in the order the business set. */}
                {/* Mockup 142's top: the logo beside the name, not
                    over it, and the line under it says whether they
                    are open and where they are. */}
                <header className="flex flex-col gap-5 pt-6">
                    <PlacePageHeader
                        name={business.name}
                        logoUrl={business.logo_url}
                        accent={accent}
                        statusLine={
                            [(hours ?? []).length > 0 ? openingLabel(hours ?? []) : null, where]
                                .filter(Boolean)
                                .join(" · ") || null
                        }
                        description={
                            business.description
                                ? truncate(business.description, 160)
                                : justJoined
                                    ? "This place is just getting set up. Follow and you'll hear when there's something on."
                                    : null
                        }
                    />

                    <div className="flex gap-2">
                        <span className="flex flex-1 rounded-full focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#151412] [&>button]:min-h-[50px] [&>button]:w-full [&>button]:rounded-full [&>button]:border-0 [&>button]:bg-[#151412] [&>button]:font-heading [&>button]:text-base [&>button]:font-extrabold [&>button]:text-brand-paper">
                            <FollowButton
                                businessId={business.id}
                                initialFollowing={Boolean(follow)}
                                isSignedIn={Boolean(viewer)}
                                tone="ink"
                            />
                        </span>

                        {directions && (
                            <a
                                href={directions}
                                target="_blank"
                                rel="noreferrer"
                                className="flex min-h-[50px] flex-1 items-center justify-center gap-1.5 self-stretch rounded-full bg-[#E7E2D6] px-5 font-heading text-base font-extrabold text-[#151412] no-underline"
                            >
                                Directions
                            </a>
                        )}
                    </div>
                </header>

                {/* Only on the link we sent them, and only with the
                    token on it. The ordinary "is this your business?"
                    panel is on the business page and belongs there: on
                    a bio page it is a form shown to a customer, about a
                    page they do not own, saying out loud that nobody
                    has claimed it. */}
                {unclaimed && tokenClaims && (
                    <div className="mt-7 space-y-5">
                        {/* The pitch before the ask: a mock-up of their
                            own page beats any description of one. */}
                        <Examples
                            offer={examples.offer}
                            reward={examples.reward}
                            stamps={examples.stamps ?? DEFAULT_STAMPS}
                            customerView={previewLink(offeredToken!, business.name)}
                        />

                        <OneTap
                            token={offeredToken!}
                            businessName={business.name}
                            error={claimError ?? null}
                        />
                    </div>
                )}

                {/* Their arrangement, or the default when they have
                    never touched it. Every block is optional and every
                    one knows how to render nothing, so a page with one
                    offer on it and nothing else is still a page. */}
                {/* Mockup 144: one column up to the breakpoint, two
                    above it, capped at 1040 and centred. Nothing is
                    hidden or added between the sizes -- the same
                    sections, in the business's order, dealt into two
                    piles. The left carries what tells you about the
                    place, the right what you can do. */}
                {/* The two piles are wrappers only above the
                    breakpoint. Below it they are display:contents, so
                    every block is a child of this one column and the
                    order prop puts it back where the business put it.
                    Dealing them into piles and letting the DOM decide
                    gave a phone the whole left pile and then the right
                    one, which is nobody's order -- mockup 142
                    interleaves them. */}
                <div className="mt-7 flex flex-col gap-[18px] lg:flex-row lg:flex-wrap lg:items-start lg:gap-x-14 lg:gap-y-7">
                    <div className="contents lg:flex lg:min-w-0 lg:flex-[1_1_340px] lg:flex-col lg:gap-[18px]">
                        {shown
                            .filter((section) => LEFT_ON_DESKTOP.has(section.kind))
                            .map(blockFor)}
                    </div>

                    <div className="contents lg:flex lg:min-w-0 lg:flex-[1.2_1_400px] lg:flex-col lg:gap-3.5">
                        {shown
                            .filter((section) => !LEFT_ON_DESKTOP.has(section.kind))
                            .map(blockFor)}
                    </div>
                </div>

                {/* Ours, at the bottom, the size of a credit. Anything
                    louder and this stops being their page. */}
                <p className="mt-10 text-center text-xs text-brand-muted">
                    {/* Contact, not /report: Phase 8 builds the
                        reports list and the admin action behind it,
                        and until then this has to reach a person
                        rather than a page that does nothing. The
                        handle rides along so the message says which
                        page it is about. */}
                    <Link
                        href={`/contact?about=${encodeURIComponent(handle)}`}
                        className="hover:text-brand-ink/80"
                    >
                        Report this page
                    </Link>
                    {" · "}
                    <Link href={onward(handlePath(handle))} className="hover:text-brand-accent-text">
                        {business.name} on {siteName}
                    </Link>
                </p>
            </div>
        </main>
    );
}
