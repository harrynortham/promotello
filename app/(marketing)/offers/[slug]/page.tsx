import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import { Tear } from "@/components/cards/parts";
import { CARD_BODY, CARD_INK, CARD_NOTE, CARD_TEAR_PAGE } from "@/lib/card-design";
import {
    Alert,
    AlertAction,
    AlertDescription,
    AlertTitle,
} from "@/components/ui/alert";
import { BRAND_ACCENT } from "@/lib/brand";
import { offerIsOnNow } from "@/lib/offer-on-now";
import { availabilityLine, availabilityParts } from "@/lib/schedule";
import { initialsOf } from "@/lib/shop-initials";
import { timeZoneFor } from "@/lib/time-zone";
import { openingLabel, type HoursRow } from "@/lib/business-hours";
import { notFound, permanentRedirect } from "next/navigation";

import {
    FiCalendar,
    FiChevronDown,
    FiClock,
    FiMapPin,
    FiTag,
} from "react-icons/fi";

import { SectionHeading } from "@/components/listing-ui";
import { OfferCard } from "@/components/offer-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { addressParts, directionsUrl } from "@/lib/address";
import { topLevelFor } from "@/lib/categories";
import { getLiveCities } from "@/lib/cities";
import { getCategories, getLiveOffers } from "@/lib/listings";
import { absoluteUrl, jsonLd, siteName, truncate } from "@/lib/site";
import { createPublicClient } from "@/utils/supabase/public";
import { createClient } from "@/utils/supabase/server";

import RedeemButton from "./redeem-button";
import { getLiveCity } from "@/lib/cities";
import { RememberCity } from "@/components/remember-city";
import { OffersListing, offersMetadata } from "../offers-listing";
import { FollowButton } from "@/components/follow-button";
import { ShareOfferButton } from "@/components/share-offer-button";
import { offerShareCaption, shareLink } from "@/lib/share";
import { PageViewTracker } from "@/components/page-view-tracker";
import { businessPath, canonicalPath } from "@/lib/slugs";
import { storedImage } from "@/lib/images";

type OfferPageProps = {
    params: Promise<{
        slug: string;
    }>;
};

// The page's own shape: the place row, the ticket, and the details
// beside it on a wide screen. A fallback that does not match does not
// fade in, it rearranges (docs/DASHBOARD-PAGES.md) -- and this one was
// still the old two-box grid.
//
// This page is paper, so the blocks tint from the ink. The same class
// strings as the page itself, so the two cannot drift.
function LoadingState() {
    const block = "bg-brand-ink/10";

    return (
        <main className="min-h-screen bg-brand-paper pb-20 text-brand-ink">
            <div className="mx-auto max-w-[1040px] px-4 pt-4 sm:px-12 sm:pt-6">
                <div className="flex flex-col gap-[22px] lg:flex-row lg:items-start lg:gap-14">
                    <div className="flex flex-col gap-[22px] lg:w-[440px] lg:flex-none">
                        {/* The place row, which is always there. */}
                        <div className="flex min-h-12 items-center gap-3">
                            <Skeleton className={`size-11 flex-none rounded-full ${block}`} />
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <Skeleton className={`h-5 w-40 rounded-lg ${block}`} />
                                <Skeleton className={`h-4 w-52 rounded-lg ${block}`} />
                            </div>
                        </div>

                        {/* The ticket: a photo's worth of space, the
                            coloured header, and the action area. */}
                        <div className="overflow-hidden rounded-3xl">
                            <Skeleton className={`block aspect-video w-full rounded-none ${block}`} />
                            <div className="flex flex-col gap-[14px] bg-brand-ink/5 px-[22px] pb-7 pt-[22px]">
                                <Skeleton className={`h-[30px] w-24 rounded-[8px] ${block}`} />
                                <Skeleton className={`h-12 w-64 max-w-full rounded-lg ${block}`} />
                                <Skeleton className={`h-6 w-48 max-w-full rounded-lg ${block}`} />
                            </div>
                            <div className="flex flex-col gap-3 px-[22px] pb-[22px] pt-[26px]" style={{ background: CARD_BODY }}>
                                <Skeleton className={`h-[60px] w-full rounded-full ${block}`} />
                                <Skeleton className={`mx-auto h-5 w-60 max-w-full rounded-lg ${block}`} />
                            </div>
                        </div>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-7 lg:pt-[70px]">
                        {/* Two rows, because an offer with no limit has
                            two: when, and when it ends. */}
                        <div className="border-b border-[#CFC8B8]">
                            {[1, 2].map((row) => (
                                <div
                                    key={row}
                                    className="flex min-h-[52px] items-center gap-3 border-t border-[#CFC8B8]"
                                >
                                    <Skeleton className={`size-5 flex-none rounded ${block}`} />
                                    <Skeleton className={`h-4 w-20 flex-none rounded-lg ${block}`} />
                                    <Skeleton className={`ml-auto h-4 w-28 rounded-lg ${block}`} />
                                </div>
                            ))}
                        </div>

                        {[1, 2].map((section) => (
                            <div key={section} className="flex flex-col gap-2">
                                <Skeleton className={`h-8 w-44 rounded-lg ${block}`} />
                                <Skeleton className={`h-5 w-full rounded-lg ${block}`} />
                                <Skeleton className={`h-5 w-3/4 rounded-lg ${block}`} />
                            </div>
                        ))}

                        <div className="border-y border-[#CFC8B8] py-4">
                            <Skeleton className={`h-6 w-32 rounded-lg ${block}`} />
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}

function formatExpiry(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
}

export async function generateMetadata({
    params,
}: OfferPageProps): Promise<Metadata> {
    const { slug } = await params;

    // /offers/<city> is the offers listing for that city.
    const city = await getLiveCity(slug);

    if (city) {
        return offersMetadata(city);
    }

    const { data: offer } = await createPublicClient()
        .from("offers")
        .select(
            "slug, title, discount, description, image_url, businesses!inner ( name, logo_url, is_sample, business_handles ( handle, is_current ), business_locations ( city, region ) )",
        )
        .eq("slug", slug)
        .maybeSingle();

    if (!offer) {
        // Its business's team can preview an offer before it's approved.
        const { data: own } = await (await createClient())
            .from("offers")
            .select("title")
            .eq("slug", slug)
            .maybeSingle();
        return { title: own?.title ?? "Offer not found", robots: { index: false } };
    }

    const found = Array.isArray(offer.businesses) ? offer.businesses[0] : offer.businesses;
    // businessPath() takes the handle when it is there, so unwrapping
    // it here points every link on this page at /@handle rather than
    // through the redirect.
    const business = found && {
        ...found,
        handle: found.business_handles?.find((row) => row.is_current)?.handle ?? null,
    };

    const title = business
        ? `${offer.discount} at ${business.name}: ${offer.title}`
        : `${offer.discount}: ${offer.title}`;

    // "Clifton, Bristol": people search for the place as much as the thing,
    // and the business's own words don't always name it.
    const spot = Array.isArray(business?.business_locations)
        ? business.business_locations[0]
        : business?.business_locations;
    const where = [spot?.region, spot?.city]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");
    const description = truncate(
        where && !offer.description.includes(where)
            ? `${offer.description} At ${business?.name} in ${where}.`
            : offer.description,
    );
    const path = `/offers/${offer.slug}`;

    return {
        title,
        description,
        alternates: { canonical: path },
        // Sample (demo) listings must never appear in search results.
        robots: business?.is_sample ? { index: false, follow: false } : undefined,
        openGraph: {
            type: "website",
            url: path,
            title,
            description,
            // The image comes from opengraph-image.tsx (photo, deal and business).
        },
    };
}

async function OfferContent({ params }: OfferPageProps) {
    await connection();

    const { slug } = await params;
    const supabase = await createClient();

    const { data: offer, error: offerError } = await supabase
        .from("offers")
        .select(
            `
                id,
                slug,
                category,
                discount,
                title,
                description,
                availability,
                expires_at,
                terms,
                image_url,
                category_id,
                max_redemptions,
                redemption_count,
                approval_status,
                available_days,
                available_from,
                available_until,
                businesses!inner (
                    id,
                    slug,
                    name,
                    logo_url,
                    bio_accent,
                    approval_status,
                    is_sample,
                    business_handles ( handle, is_current ),
                    business_locations (
                        name,
                        address_line_1,
                        address_line_2,
                        city,
                        region,
                        postal_code,
                        street_private,
                        time_zone
                    )
                )
            `,
        )
        // No approval filters: RLS only returns an unapproved offer or business to
        // the business's own team (and platform admins), who see it as a preview.
        .eq("slug", slug)
        .is("plan_paused_at", null)
        .maybeSingle();

    if (offerError) {
        throw new Error("We couldn’t load this offer. Please try again.");
    }

    if (!offer) {
        // An old address (the proxy usually redirects these first).
        const moved = await canonicalPath("offer", slug);
        if (moved) permanentRedirect(moved);
        notFound();
    }

    const found = Array.isArray(offer.businesses) ? offer.businesses[0] : offer.businesses;
    // businessPath() takes the handle when it is there, so unwrapping
    // it here points every link on this page at /@handle rather than
    // through the redirect.
    const business = found && {
        ...found,
        handle: found.business_handles?.find((row) => row.is_current)?.handle ?? null,
    };

    if (!business) {
        notFound();
    }

    const isPreview = offer.approval_status !== "approved" || business.approval_status !== "approved";

    const locations = business.business_locations;
    const location = Array.isArray(locations) ? locations[0] : locations;
    const address = addressParts(location);
    const directions = directionsUrl(address);
    const area = location?.region || location?.city || null;

    const {
        data: { user },
    } = await supabase.auth.getUser();

    const existingResult = user
        ? await supabase
            .from("offer_redemptions")
            .select("id, redemption_code, used_at")
            .eq("offer_id", offer.id)
            .eq("user_id", user.id)
            .maybeSingle()
        : { data: null, error: null };

    // Whether the person reading this runs the shop. redeem_offer()
    // refuses a member's claim (M7), so the button is not offered to
    // one -- a button that cannot work is worse than no button.
    //
    // Only asked when somebody is signed in, so a public page that
    // nobody is reading costs nothing extra.
    const yourOwnShop = user
        ? Boolean(
            (
                await supabase
                    .from("business_members")
                    .select("business_id")
                    .eq("business_id", business.id)
                    .eq("user_id", user.id)
                    .maybeSingle()
            ).data,
        )
        : false;

    const { data: follow } = user
        ? await supabase
            .from("business_followers")
            .select("business_id")
            .eq("business_id", business.id)
            .eq("user_id", user.id)
            .maybeSingle()
        : { data: null };

    if (existingResult.error) {
        throw new Error(
            "We couldn’t check your voucher. Please refresh and try again.",
        );
    }

    const today = new Date().toISOString().slice(0, 10);

    const isExpired =
        Boolean(offer.expires_at) &&
        offer.expires_at !== null &&
        offer.expires_at.slice(0, 10) < today;


    const remainingClaims =
        offer.max_redemptions === null
            ? null
            : Math.max(
                offer.max_redemptions -
                (offer.redemption_count ?? 0),
                0,
            );

    const isFullyClaimed = remainingClaims === 0;

    // Related offers come from the public listings (what any visitor sees).
    const [groups, liveOffers] = await Promise.all([
        getCategories(),
        getLiveOffers(),
    ]);

    const group = topLevelFor(offer.category_id, groups);

    const moreFromBusiness = liveOffers
        .filter((item) => item.business.id === business.id && item.id !== offer.id)
        .slice(0, 4);

    // Same category, nearest (same area) first.
    // No sample check in here: getLiveOffers() excludes invented places
    // for every caller now, so a filter at this end would be dead logic
    // reading as a live rule (M9).
    const similarOffers = group
        ? liveOffers
            .filter(
                (item) =>
                    item.business.id !== business.id &&
                    topLevelFor(item.categoryId, groups)?.id === group.id,
            )
            .sort(
                (a, b) =>
                    Number(b.business.area === area) -
                    Number(a.business.area === area),
            )
            .slice(0, 4)
        : [];

    // "Open today till 11pm" under the address (203). The page did not
    // load hours before; openingLabel() is the settled wording for this
    // and already reads a closing time past midnight as the next
    // morning, so it says "Open until 11pm" rather than the mockup's
    // "Open today till 11pm" -- one fact, one phrasing, everywhere.
    const { data: hours } = await supabase
        .from("business_hours")
        .select("day_of_week, is_closed, opens_at, closes_at")
        .eq("business_id", business.id);

    const openingToday = hours && hours.length > 0
        ? openingLabel(hours as HoursRow[], new Date(), timeZoneFor(location))
        : null;

    // The place's own colour on the ticket's header, lime when it has
    // not picked one (mockups 203 to 205).
    const accent = business.bio_accent ?? BRAND_ACCENT;

    const initials = initialsOf(business.name);

    // "Pub · Gloucester Road, Bristol" under the name.
    const placeLine = [offer.category, [location?.city].filter(Boolean).join("")]
        .filter(Boolean)
        .join(" · ");

    // The badge on the header. "On now" only when somebody standing in
    // the shop could use it; otherwise when it runs, which is the line
    // availabilityLine() already builds.
    const onNow = offerIsOnNow(
        {
            days: offer.available_days,
            from: offer.available_from,
            until: offer.available_until,
        },
        new Date(),
        timeZoneFor(location),
    );

    // When it runs, built from the columns rather than read off the
    // stored availability string -- that string is written when the
    // offer is saved, so a window changed underneath it says the old
    // thing. "On any time" was what the stale version produced.
    const runsWhen = availabilityLine(
        availabilityParts({
            availableDays: offer.available_days ?? [],
            availableFrom: (offer.available_from ?? "").slice(0, 5),
            availableUntil: (offer.available_until ?? "").slice(0, 5),
            audience: "everyone",
        }),
    );

    // An offer with no window at all is on whenever the shop is, so
    // there is nothing to fall back to and "On now" is simply true.
    const badge = isExpired
        ? "Ended"
        : isFullyClaimed
            ? "All gone"
            : existingResult.data
                ? "It's yours"
                : isPreview
                    ? "Preview"
                    : onNow
                        ? "On now"
                        // Not lower-cased: the badge is uppercased by
                        // its own CSS, so lowering it first only turned
                        // "Fridays" into "fridays" on the way through.
                        : `On ${runsWhen}`;

    // Three rows, in the mockups' order: when, when it ends, and how
    // many are left. No "Left" row for an offer with no limit.
    const facts = [
        { icon: FiClock, label: "When", value: runsWhen },
        {
            icon: FiCalendar,
            label: isExpired ? "Ended" : "Ends",
            value: formatExpiry(offer.expires_at),
        },
        ...(remainingClaims !== null && offer.max_redemptions !== null
            ? [
                {
                    icon: FiTag,
                    label: "Left",
                    value: `${remainingClaims} of ${offer.max_redemptions}`,
                },
            ]
            : []),
    ];

    // What search engines and assistants are told this page is: the offer
    // itself, sold by the business, in the place it can be used. The
    // business's own page carries the full LocalBusiness, and the seller
    // here points at it rather than repeating it.
    const pageUrl = absoluteUrl(`/offers/${offer.slug}`);
    const businessUrl = absoluteUrl(businessPath(business));
    const cityPage = (await getLiveCities()).find((item) => item.name === location?.city) ?? null;

    const structuredData = {
        "@context": "https://schema.org",
        "@type": "Offer",
        "@id": `${pageUrl}#offer`,
        name: offer.title,
        description: offer.description,
        url: pageUrl,
        image: offer.image_url ?? undefined,
        category: offer.category ?? undefined,
        validThrough: offer.expires_at ?? undefined,
        availability: isFullyClaimed
            ? "https://schema.org/SoldOut"
            : isExpired
                ? "https://schema.org/Discontinued"
                : "https://schema.org/InStock",
        // Claimed here, used in person at the business.
        availableAtOrFrom: location
            ? {
                "@type": "Place",
                name: business.name,
                address: {
                    "@type": "PostalAddress",
                    streetAddress: location.address_line_1 ?? undefined,
                    addressLocality: location.city ?? undefined,
                    addressRegion: location.region ?? undefined,
                    postalCode: location.postal_code ?? undefined,
                    addressCountry: "GB",
                },
            }
            : undefined,
        areaServed: location?.city ?? undefined,
        seller: {
            "@type": "LocalBusiness",
            "@id": `${businessUrl}#business`,
            name: business.name,
            url: businessUrl,
            image: business.logo_url ?? undefined,
        },
        offeredBy: { "@type": "Organization", name: siteName, url: absoluteUrl("/") },
    };

    // Offers › Bristol › this offer, shown under the result in search.
    const breadcrumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { name: "Offers", item: absoluteUrl("/offers") },
            ...(cityPage ? [{ name: cityPage.name, item: absoluteUrl(`/offers/${cityPage.slug}`) }] : []),
            { name: offer.title, item: pageUrl },
        ].map((crumb, index) => ({ "@type": "ListItem", position: index + 1, ...crumb })),
    };

    return (
        <main className="min-h-screen bg-brand-paper pb-20 text-brand-ink">
            {/* Only for offers people can actually find: a preview is
                noindex, and telling a crawler about it would undo that. */}
            {!isPreview && !business.is_sample && (
                <>
                    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
                    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs) }} />
                </>
            )}

            <PageViewTracker businessId={business.id} offerId={offer.id} />
            {/* 1040px and the mockups' own padding: 16px on a phone,
                48px from sm up (203 and 205). */}
            <div className="mx-auto max-w-[1040px] px-4 pt-4 sm:px-12 sm:pt-6">
                {isPreview && (
                    <Alert kind="info" className="mb-[22px]">
                        <AlertTitle>Not live yet</AlertTitle>

                        <AlertDescription>
                            This is how customers will see your offer.
                        </AlertDescription>

                        <AlertAction>
                            <Link href={`/business/${business.id}/offers`}>Manage your offers</Link>
                        </AlertAction>
                    </Alert>
                )}

                {business.is_sample && (
                    <Alert kind="info" className="mb-[22px]">
                        <AlertTitle>An example</AlertTitle>

                        <AlertDescription>
                            One of ours, to show how an offer looks. It can&apos;t be grabbed.
                        </AlertDescription>
                    </Alert>
                )}

                {/* The place, then the offer as a ticket, then what
                    there is to read about it (mockups 203 to 205).
                    Desktop keeps the ticket in view while the details
                    scroll, which is 205's two columns. */}
                <div className="flex flex-col gap-[22px] lg:flex-row lg:items-start lg:gap-14">
                    <div className="flex flex-col gap-[22px] lg:sticky lg:top-6 lg:w-[440px] lg:flex-none">
                        <Link
                            href={businessPath(business)}
                            className="flex min-h-12 items-center gap-3 text-brand-ink no-underline"
                        >
                            {business.logo_url && storedImage(business.logo_url) ? (
                                <Image
                                    src={storedImage(business.logo_url)!}
                                    alt=""
                                    width={44}
                                    height={44}
                                    className="size-11 flex-none rounded-full object-cover"
                                />
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className="flex size-11 flex-none items-center justify-center rounded-full bg-brand-ink font-heading text-base font-extrabold text-brand-paper"
                                >
                                    {initials}
                                </span>
                            )}

                            <span className="flex min-w-0 flex-col gap-px">
                                <span className="font-heading text-[19px] font-extrabold tracking-[-0.3px]">
                                    {business.name}
                                </span>
                                <span className="text-[14.5px] text-brand-muted">{placeLine}</span>
                            </span>
                        </Link>

                        {/* 24px, which is the mockup's own value -- rounded-3xl is
                                22px in this project. */}
                        <article aria-label="The offer" className="overflow-hidden rounded-[24px]">
                            {storedImage(offer.image_url) && (
                                <Image
                                    src={storedImage(offer.image_url)!}
                                    alt={offer.description || offer.title}
                                    width={880}
                                    height={495}
                                    priority
                                    sizes="(min-width: 1024px) 440px, 100vw"
                                    className="block aspect-video w-full object-cover"
                                />
                            )}

                            {/* The band says what it is and how it
                                stands; the headline is never on the
                                colour (mockup 214, drawn here by 203
                                and 205). This is that shape at the
                                page's own scale rather than the card's
                                container-query one, so the values are
                                px -- but the colours, the tear and the
                                off-white are lib/card-design.ts's. */}
                            <div
                                className="flex items-center justify-between gap-3 px-5 py-3.5 text-[12px] font-semibold uppercase tracking-[1.1px]"
                                style={{ background: accent, color: CARD_INK }}
                            >
                                <span>Offer</span>

                                <span
                                    className="flex-none rounded-[8px] px-3 py-[7px]"
                                    style={{ background: CARD_INK, color: accent }}
                                >
                                    {badge}
                                </span>
                            </div>

                            <div
                                className="flex flex-col gap-2 px-[22px] pb-7 pt-5"
                                style={{ background: CARD_BODY, color: CARD_INK }}
                            >
                                <h1 className="m-0 font-heading text-[44px] font-extrabold leading-[0.95] tracking-[-1.6px]">
                                    {offer.discount}
                                </h1>
                                <p
                                    className="m-0 text-[18px] font-medium leading-[1.3]"
                                    style={{ color: CARD_NOTE }}
                                >
                                    {offer.title}
                                </p>
                            </div>

                            {/* Where it tears, drawn by the cards so
                                there is one of them: the same bite out
                                of each side and the same dashed rule,
                                at the page's scale rather than a
                                card's (203 and 205). */}
                            <Tear size={CARD_TEAR_PAGE} />

                            <div className="flex flex-col gap-3 px-[22px] pb-[22px] pt-[26px]" style={{ background: CARD_BODY }}>
                                {isPreview ? (
                                    <>
                                        <span
                                            aria-disabled="true"
                                            className="flex min-h-[60px] items-center justify-center rounded-full bg-brand-ink font-heading text-lg font-extrabold text-brand-paper opacity-45"
                                        >
                                            Grab it
                                        </span>
                                        <p className="m-0 text-center text-[14.5px] leading-[1.45] text-brand-muted">
                                            Customers can grab this once it&apos;s live.
                                        </p>
                                    </>
                                ) : business.is_sample ? (
                                    <>
                                        <p className="m-0 text-center font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                                            An example, not a real offer.
                                        </p>
                                        <Button
                                            variant="outline"
                                            size="lg"
                                            render={<Link href="/offers" />}
                                            nativeButton={false}
                                        >
                                            See what&apos;s really on
                                        </Button>
                                    </>
                                ) : yourOwnShop ? (
                                    <>
                                        <p className="m-0 text-center font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                                            This is your offer.
                                        </p>
                                        <Button
                                            variant="outline"
                                            size="lg"
                                            render={<Link href={`/business/${business.id}/offers`} />}
                                            nativeButton={false}
                                        >
                                            Manage your offers
                                        </Button>
                                    </>
                                ) : (
                                    <RedeemButton
                                        key={offer.id}
                                        offerId={offer.id}
                                        isSignedIn={Boolean(user)}
                                        isFullyClaimed={isFullyClaimed}
                                        isExpired={isExpired}
                                        initialRedemption={existingResult.data}
                                        returnPath={`/offers/${offer.slug}`}
                                        businessId={business.id}
                                        businessName={business.name}
                                        isFollowing={Boolean(follow)}
                                        businessHref={businessPath(business)}
                                        expiresOn={
                                            offer.expires_at ? formatExpiry(offer.expires_at) : null
                                        }
                                    />
                                )}
                            </div>
                        </article>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-7 lg:pt-[70px]">
                        <ul className="m-0 list-none border-b border-[#CFC8B8] p-0">
                            {facts.map((fact) => (
                                <li
                                    key={fact.label}
                                    className="flex min-h-[52px] items-center gap-3 border-t border-[#CFC8B8]"
                                >
                                    <span className="flex text-brand-ink">
                                        <fact.icon aria-hidden="true" className="size-5 flex-none" />
                                    </span>
                                    <span className="flex-1 text-[15px] text-brand-muted">
                                        {fact.label}
                                    </span>
                                    <span className="text-right text-[15.5px] font-semibold">
                                        {fact.value}
                                    </span>
                                </li>
                            ))}
                        </ul>

                        <section className="flex flex-col gap-2">
                            <h2 className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                                What you get
                            </h2>
                            <p className="m-0 whitespace-pre-line text-base leading-[1.5]">
                                {offer.description}
                            </p>
                        </section>

                        <section className="flex flex-col gap-3">
                            <h2 className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                                Where to use it
                            </h2>

                            <div className="flex items-start gap-2 text-base leading-[1.45]">
                                <FiMapPin aria-hidden="true" className="size-5 flex-none" />
                                <span>
                                    {[business.name, ...address].join(", ")}
                                    {openingToday && (
                                        <>
                                            <br />
                                            <span className="text-[15px] text-brand-muted">
                                                {openingToday}
                                            </span>
                                        </>
                                    )}
                                </span>
                            </div>

                            <div className="flex flex-wrap gap-2.5">
                                {directions && (
                                    <Button
                                        render={
                                            <Link
                                                href={directions}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            />
                                        }
                                        nativeButton={false}
                                        variant="outline"
                                        size="md"
                                        className="flex-[1_1_150px]"
                                    >
                                        <FiMapPin aria-hidden="true" />
                                        Directions
                                    </Button>
                                )}

                                <Button
                                    render={<Link href={businessPath(business)} />}
                                    nativeButton={false}
                                    variant="outline"
                                    size="md"
                                    className="flex-[1_1_150px] whitespace-nowrap"
                                >
                                    See {business.name}
                                </Button>
                            </div>

                            {!isPreview && !isExpired && !business.is_sample && (
                                <div className="pt-1">
                                    <ShareOfferButton
                                        url={shareLink(`/offers/${offer.slug}`)}
                                        text={offerShareCaption({
                                            title: offer.title,
                                            discount: offer.discount,
                                            businessName: business.name,
                                        })}
                                    />
                                </div>
                            )}

                            <div className="pt-1">
                                <FollowButton
                                    businessId={business.id}
                                    initialFollowing={Boolean(follow)}
                                    isSignedIn={Boolean(user)}
                                    size="sm"
                                />
                            </div>
                        </section>

                        <details
                            open
                            className="border-y border-[#CFC8B8] [&_summary::-webkit-details-marker]:hidden"
                        >
                            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between font-heading text-[17px] font-extrabold">
                                Offer terms
                                <FiChevronDown aria-hidden="true" className="size-5 flex-none" />
                            </summary>
                            <p className="mb-4 mt-0 whitespace-pre-line text-[15px] leading-[1.5] text-brand-muted">
                                {offer.terms}
                            </p>
                        </details>
                    </div>
                </div>

                {moreFromBusiness.length > 0 && (
                    <section className="mt-16">
                        <SectionHeading
                            title={`More from ${business.name}`}
                            href={businessPath(business)}
                            linkLabel="View business"
                        />

                        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {moreFromBusiness.map((item) => (
                                <OfferCard
                                    key={item.id}
                                    slug={item.slug}
                                    discount={item.discount}
                                    title={item.title}
                                    description={item.description}
                                    availability={item.availability}
                                    imageUrl={item.imageUrl}
                                    expiresAt={item.expiresAt}
                                    example={item.business.isSample}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {similarOffers.length > 0 && group && (
                    <section className="mt-16">
                        <SectionHeading
                            title={area ? `More ${group.name.toLowerCase()} near ${area}` : `More ${group.name.toLowerCase()}`}
                            href={`/categories/${group.slug}`}
                            linkLabel={`All ${group.name.toLowerCase()}`}
                        />

                        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {similarOffers.map((item) => (
                                <OfferCard
                                    key={item.id}
                                    slug={item.slug}
                                    discount={item.discount}
                                    title={item.title}
                                    description={item.description}
                                    availability={item.availability}
                                    business={item.business.name}
                                    businessLogoUrl={item.business.logoUrl}
                                    imageUrl={item.imageUrl}
                                    expiresAt={item.expiresAt}
                                    area={item.business.area}
                                    example={item.business.isSample}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}

// Either one offer, or (when the slug is a live city, e.g. /offers/bristol)
// the offers listing for that city. Offer slugs end in a random code, so
// they never match a city.
async function OfferOrCityListing({ params, searchParams }: OfferPageProps & { searchParams: Promise<Record<string, string>> }) {
    const city = await getLiveCity((await params).slug);

    if (city) {
        return (
            <>
                <RememberCity slug={city.slug} />
                <OffersListing city={city} searchParams={searchParams} />
            </>
        );
    }

    return <OfferContent params={params} />;
}

export default function OfferPage({
    params,
    searchParams,
}: OfferPageProps & { searchParams: Promise<Record<string, string>> }) {
    return (
        <Suspense fallback={<LoadingState />}>
            <OfferOrCityListing params={params} searchParams={searchParams} />
        </Suspense>
    );
}