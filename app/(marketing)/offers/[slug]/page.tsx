import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";

import {
    FiCalendar,
    FiChevronRight,
    FiClock,
    FiMapPin,
    FiNavigation,
    FiUsers,
} from "react-icons/fi";

import { CoverExampleBadge } from "@/components/cover-badges";
import { PreviewNotice } from "@/components/preview-notice";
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

function LoadingState() {
    return (
        <main className="min-h-screen bg-brand-paper px-6 pt-8 sm:px-10">
            <div className="mx-auto max-w-6xl">
                <Skeleton className="h-5 w-56 rounded-md" />
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
                    <Skeleton className="aspect-[16/9] rounded-3xl lg:aspect-[4/3]" />
                    <Skeleton className="h-96 rounded-3xl" />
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
                businesses!inner (
                    id,
                    slug,
                    name,
                    logo_url,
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
                        street_private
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

    const daysLeft = Math.round(
        (new Date(offer.expires_at).getTime() - new Date(today).getTime()) /
        86_400_000,
    );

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
    const similarOffers = group
        ? liveOffers
            .filter(
                (item) =>
                    item.business.id !== business.id &&
                    topLevelFor(item.categoryId, groups)?.id === group.id &&
                    // A real offer's page does not recommend invented
                    // ones. "More food & drink near Bristol" under a
                    // real shop's offer listed Scoop Theory, Tidewater
                    // Taproom and Forno Rosso -- places that do not
                    // exist, with offers nobody can claim, badged
                    // Example and sitting in the one place on the page
                    // that is meant to send somebody somewhere (M9).
                    //
                    // The other way round is fine: an example offer's
                    // page is already an example, so it may show its
                    // own kind.
                    (business.is_sample || !item.business.isSample),
            )
            .sort(
                (a, b) =>
                    Number(b.business.area === area) -
                    Number(a.business.area === area),
            )
            .slice(0, 4)
        : [];

    const facts = [
        {
            icon: FiClock,
            label: isExpired
                ? "Expired"
                : daysLeft <= 0
                    ? "Ends today"
                    : daysLeft <= 14
                        ? `Ends in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`
                        : `Ends ${formatExpiry(offer.expires_at)}`,
            highlight: !isExpired && daysLeft <= 14,
        },
        { icon: FiCalendar, label: offer.availability, highlight: false },
        ...(remainingClaims !== null && !isExpired && remainingClaims > 0
            ? [
                {
                    icon: FiUsers,
                    label: `${remainingClaims} ${remainingClaims === 1 ? "claim" : "claims"} left`,
                    highlight: remainingClaims <= 20,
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
            <div className="mx-auto max-w-6xl px-6 pt-5 sm:px-10 sm:pt-8">
                <nav
                    aria-label="Breadcrumb"
                    className="flex items-center gap-1.5 text-sm text-brand-ink/70"
                >
                    <Link href="/offers" className="hover:text-brand-accent-text">
                        Offers
                    </Link>
                    {group && (
                        <>
                            <FiChevronRight aria-hidden="true" className="size-3.5" />
                            <Link
                                href={`/categories/${group.slug}`}
                                className="hover:text-brand-accent-text"
                            >
                                {group.name}
                            </Link>
                        </>
                    )}
                    <FiChevronRight aria-hidden="true" className="size-3.5" />
                    <span className="truncate text-brand-ink/80">{business.name}</span>
                </nav>

                {isPreview && (
                    <div className="mt-4">
                        <PreviewNotice what="offer" />
                    </div>
                )}

                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
                    <div className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-[#E8E2D3] sm:aspect-[16/10] lg:col-start-1 lg:row-start-1 lg:aspect-[4/3]">
                        {storedImage(offer.image_url) ? (
                            <Image
                                src={storedImage(offer.image_url)!}
                                alt={offer.title}
                                fill
                                priority
                                sizes="(min-width: 1024px) 640px, 100vw"
                                className="object-cover"
                            />
                        ) : (
                            <div
                                className={`flex h-full items-center justify-center bg-gradient-to-br from-brand-accent/20 via-[#E8E2D3] to-brand-paper px-8 text-center font-semibold text-brand-accent-text ${offer.discount.length > 24 ? "text-3xl" : offer.discount.length > 12 ? "text-4xl" : "text-5xl"}`}
                            >
                                {offer.discount}
                            </div>
                        )}

                        {/* Without a photo the discount is already the whole
                            picture, so the corner pill would just say it twice. */}
                        {offer.image_url && (
                            <span className="absolute left-4 top-4 max-w-[70%] truncate rounded-full bg-brand-accent px-4 py-1.5 text-base font-semibold text-brand-on-accent shadow-sm">
                                {offer.discount}
                            </span>
                        )}

                        {business.is_sample && <CoverExampleBadge what="offer" />}
                    </div>

                    <aside className="rounded-3xl border border-brand-ink/10 bg-white p-6 shadow-sm sm:p-7 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24">
                        <Link
                            href={businessPath(business)}
                            className="group flex items-center gap-3"
                        >
                            {storedImage(business.logo_url) ? (
                                <Image
                                    src={storedImage(business.logo_url)!}
                                    alt=""
                                    width={44}
                                    height={44}
                                    className="size-11 rounded-xl object-cover"
                                />
                            ) : (
                                <span className="flex size-11 items-center justify-center rounded-xl bg-[#E8E2D3] font-semibold text-brand-accent-text">
                                    {business.name.charAt(0).toUpperCase()}
                                </span>
                            )}

                            <span className="min-w-0">
                                <span className="block truncate font-semibold group-hover:text-brand-accent-text">
                                    {business.name}
                                </span>
                                {area && (
                                    <span className="mt-0.5 flex items-center gap-1 text-sm text-brand-ink/70">
                                        <FiMapPin aria-hidden="true" className="size-3.5" />
                                        {area}
                                    </span>
                                )}
                            </span>
                        </Link>

                        <h1 className="mt-5 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                            {offer.title}
                        </h1>

                        <ul className="mt-5 space-y-2.5">
                            {facts.map((fact) => {
                                const Icon = fact.icon;

                                return (
                                    <li
                                        key={fact.label}
                                        className={`flex items-center gap-2.5 text-sm ${fact.highlight ? "font-semibold text-brand-accent-text" : "text-brand-ink/75"}`}
                                    >
                                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                                        {fact.label}
                                    </li>
                                );
                            })}
                        </ul>

                        {isPreview ? (
                            <p className="mt-6 rounded-xl bg-brand-paper px-4 py-3 text-center text-sm text-brand-ink/75">
                                Customers can claim this once it&apos;s live.
                            </p>
                        ) : yourOwnShop ? (
                            // Your own shop's offer. redeem_offer()
                            // refuses it (M7) -- claiming your own and
                            // marking it used counted in "people
                            // grabbed an offer" and in Billing's
                            // "Promotello sent 1 person through your
                            // door" -- so the button is not offered,
                            // the way an example offer's is not.
                            <p className="mt-6 rounded-xl bg-brand-paper px-4 py-3 text-sm leading-6 text-brand-ink/75">
                                This is your offer, so there&apos;s nothing to claim.{" "}
                                <Link
                                    href={`/business/${business.id}/offers`}
                                    className="font-medium text-brand-accent-text underline underline-offset-4"
                                >
                                    Manage your offers
                                </Link>
                            </p>
                        ) : business.is_sample ? (
                            <p className="mt-6 rounded-xl bg-brand-paper px-4 py-3 text-sm leading-6 text-brand-ink/75">
                                Example offers can&apos;t be claimed.{" "}
                                <Link href="/offers" className="font-medium text-brand-accent-text underline underline-offset-4">
                                    Browse real offers
                                </Link>
                            </p>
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
                            />
                        )}

                        {!isPreview && !business.is_sample && !existingResult.data && !isExpired && !isFullyClaimed && (
                            <p className="mt-4 text-center text-xs leading-5 text-brand-ink/70">
                                Free to claim. Show your code when you pay.
                            </p>
                        )}

                        {!isPreview && !isExpired && !business.is_sample && (
                            <ShareOfferButton
                                url={shareLink(`/offers/${offer.slug}`)}
                                text={offerShareCaption({ title: offer.title, discount: offer.discount, businessName: business.name })}
                            />
                        )}
                    </aside>

                    {/* What there is to read about the offer, in one card with
                        rules between its parts rather than three that each
                        need their own gap. */}
                    <article className="divide-y divide-brand-ink/10 overflow-hidden rounded-3xl border border-brand-ink/10 bg-white lg:col-start-1 lg:row-start-2">
                        <section className="p-6 sm:p-8">
                            <h2 className="text-lg font-semibold">About this offer</h2>
                            <p className="mt-3 whitespace-pre-line leading-7 text-brand-ink/70">
                                {offer.description}
                            </p>
                        </section>

                        <section className="p-6 sm:p-8">
                            <h2 className="text-lg font-semibold">Terms</h2>
                            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-brand-ink/65">
                                {offer.terms}
                            </p>
                        </section>

                        <section className="p-6 sm:p-8">
                            <h2 className="text-lg font-semibold">Where to use it</h2>

                            <p className="mt-3 font-medium">{business.name}</p>

                            {address.length > 0 && (
                                <address className="mt-1 not-italic text-sm leading-6 text-brand-ink/65">
                                    {address.join(", ")}
                                </address>
                            )}

                            <div className="mt-5 flex flex-wrap gap-2">
                                {directions && (
                                    <Button
                                        render={
                                            <a
                                                href={directions}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            />
                                        }
                                        nativeButton={false}
                                        variant="outline"
                                        size="sm"
                                    >
                                        <FiNavigation aria-hidden="true" />
                                        Directions
                                    </Button>
                                )}

                                <Button
                                    render={<Link href={businessPath(business)} />}
                                    nativeButton={false}
                                    variant="outline"
                                    size="sm"
                                >
                                    Opening hours and more
                                </Button>

                                <FollowButton
                                    businessId={business.id}
                                    initialFollowing={Boolean(follow)}
                                    isSignedIn={Boolean(user)}
                                    size="sm"
                                />
                            </div>
                        </section>
                    </article>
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