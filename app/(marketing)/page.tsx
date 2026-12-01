import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { FiArrowRight, FiCheckCircle, FiMapPin, FiSearch, FiSmartphone } from "react-icons/fi";

import { DIRECTORY_ENABLED } from "@/lib/features";
import { PrelaunchHome, PrelaunchLoading } from "./prelaunch-home";
import { BusinessCard } from "@/components/business-card";
import {
    CategoryTile,
    SearchForm,
    SectionHeading,
} from "@/components/listing-ui";
import { OfferCard } from "@/components/offer-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    areasFrom,
    categoryImage,
    filterOffers,
    getCategories,
    getLiveOffers,
    getPublicBusinesses,
    interleaveByCity,
    offerCountsByCategory,
} from "@/lib/listings";
import { LocationSearch } from "@/components/location-search";
import { areaPath, cityPhotosFor, getLiveCities, placeIsOneCity, placeName, type City } from "@/lib/cities";
import { getVisitorContext } from "@/lib/visitor";
import { absoluteUrl, jsonLd, siteDescription, siteName, socialProfiles } from "@/lib/site";

const steps = [
    {
        icon: FiSearch,
        title: "Find an offer",
        description: "Browse deals from local cafés, shops and studios near you.",
    },
    {
        icon: FiSmartphone,
        title: "Claim your code",
        description: "Sign in and claim the offer. Your code is saved to your account.",
    },
    {
        icon: FiCheckCircle,
        title: "Show it in store",
        description: "Show your code when you pay, and the business applies the discount.",
    },
];

function HomeLoading() {
    return (
        <div className="mx-auto max-w-7xl px-6 py-16 sm:px-10">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                    <Skeleton key={item} className="aspect-[5/4] rounded-2xl" />
                ))}
            </div>
        </div>
    );
}

async function HomeListings({ city }: { city: City | null }) {
    await connection();

    const [groups, offers, businesses, place, photos, places] = await Promise.all([
        getCategories(),
        getLiveOffers(city?.id),
        getPublicBusinesses(city?.id),
        placeName(city),
        cityPhotosFor(city),
        getLiveCities(),
    ]);

    const suffix = city ? `/${city.slug}` : "";

    const counts = offerCountsByCategory(offers, groups);

    // Across cities, take one from each in turn: everything is newest-first,
    // so otherwise the city that joined last fills both strips. "Ending soon"
    // keeps its own order, which is the point of it.
    const mix = <T,>(items: T[], cityOf: (item: T) => string | null) =>
        city ? items : interleaveByCity(items, cityOf);

    const newest = mix(offers, (offer) => offer.business.cityId).slice(0, 8);
    const endingSoon = filterOffers(offers, groups, { sort: "ending-soon" }).slice(0, 4);
    const featured = mix(
        businesses.filter((business) => business.offerCount > 0),
        (business) => business.cityId,
    ).slice(0, 6);

    // Inside a city, the places to explore are its neighbourhoods. Across
    // every city they are the cities themselves: a list mixing Clifton with
    // Larkhall doesn't tell anyone where either one is.
    const destinations = city
        ? areasFrom(businesses)
            .slice(0, 10)
            .map((area) => {
                const home = places.find((item) => item.id === (area.cityId ?? city.id));
                return {
                    name: area.name,
                    href: (home && areaPath(home, area.name)) ?? `/explore${suffix}?area=${encodeURIComponent(area.name)}`,
                };
            })
        : places.map((item) => ({ name: item.name, href: `/explore/${item.slug}` }));

    return (
        <>
            <section className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
                <SectionHeading
                    eyebrow="Browse by category"
                    title="What are you in the mood for?"
                    href="/categories"
                    linkLabel="All categories"
                />

                <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {groups.map((group) => (
                        <CategoryTile
                            key={group.id}
                            href={`/categories/${group.slug}${suffix}`}
                            name={group.name}
                            tagline={group.description}
                            image={categoryImage(group)}
                            count={counts[group.slug] ?? 0}
                        />
                    ))}
                </div>
            </section>

            {newest.length > 0 && (
                <section className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
                    <SectionHeading
                        eyebrow="Fresh offers"
                        title="New on Promotello"
                        description={`The latest offers from businesses around ${place}.`}
                        href={`/offers${suffix}`}
                        linkLabel="Browse all offers"
                    />

                    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {newest.map((offer) => (
                            <OfferCard
                                key={offer.id}
                                slug={offer.slug}
                                discount={offer.discount}
                                title={offer.title}
                                description={offer.description}
                                availability={offer.availability}
                                business={offer.business.name}
                                businessLogoUrl={offer.business.logoUrl}
                                example={offer.business.isSample}
                                imageUrl={offer.imageUrl}
                                expiresAt={offer.expiresAt}
                                area={offer.business.area}
                                city={city ? null : offer.business.city}
                            />
                        ))}
                    </div>
                </section>
            )}

            {destinations.length > 0 && (
                <section className="mx-auto max-w-7xl py-10 sm:py-14 px-6 sm:px-10">
                    <div className="grid overflow-hidden rounded-3xl bg-brand-ink text-white lg:grid-cols-[1.1fr_0.9fr]">
                        <div className="p-8 sm:p-12">
                            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#C8F53C]">
                                {city ? `Explore ${place}` : "Choose where to look"}
                            </p>

                            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                                Find something good on your doorstep.
                            </h2>

                            <p className="mt-4 max-w-lg text-white/70">
                                {city
                                    ? `See what local businesses are offering in each part of ${place}.`
                                    : `See what local businesses are offering, ${destinations.length === 1 ? "in" : "city by city, across"} ${place}.`}

                            </p>

                            <div className="mt-8 flex flex-wrap gap-2">
                                {destinations.map((area) => (
                                    <Link
                                        key={area.href}
                                        href={area.href}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white/85 transition hover:border-white/40 hover:bg-white/10 hover:text-white"
                                    >
                                        <FiMapPin aria-hidden="true" className="size-3.5" />
                                        {area.name}
                                    </Link>
                                ))}
                            </div>
                        </div>

                        <div className="relative min-h-64">
                            <Image
                                src={photos.feature}
                                alt={photos.featureAlt}
                                fill
                                sizes="(min-width: 1024px) 45vw, 100vw"
                                className="object-cover"
                            />
                        </div>
                    </div>
                </section>
            )}

            {endingSoon.length > 0 && (
                <section className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
                    <SectionHeading
                        eyebrow="Don't miss out"
                        title="Ending soon"
                        href={`/offers${suffix}?sort=ending-soon`}
                        linkLabel="See what's ending"
                    />

                    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {endingSoon.map((offer) => (
                            <OfferCard
                                key={offer.id}
                                slug={offer.slug}
                                discount={offer.discount}
                                title={offer.title}
                                description={offer.description}
                                availability={offer.availability}
                                business={offer.business.name}
                                businessLogoUrl={offer.business.logoUrl}
                                example={offer.business.isSample}
                                imageUrl={offer.imageUrl}
                                expiresAt={offer.expiresAt}
                                area={offer.business.area}
                                city={city ? null : offer.business.city}
                            />
                        ))}
                    </div>
                </section>
            )}

            {featured.length > 0 && (
                <section className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
                    <SectionHeading
                        eyebrow="Local favourites"
                        title="Businesses worth knowing"
                        href={`/businesses${suffix}`}
                        linkLabel="All businesses"
                    />

                    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {featured.map((business) => (
                            <BusinessCard key={business.id} business={business} showCity={!city} />
                        ))}
                    </div>
                </section>
            )}
        </>
    );
}

async function HeroStats({ city }: { city: City | null }) {
    await connection();

    const [offers, businesses, place, oneCity] = await Promise.all([
        getLiveOffers(city?.id),
        getPublicBusinesses(city?.id),
        placeName(city),
        placeIsOneCity(city),
    ]);

    if (offers.length === 0) {
        return null;
    }

    return (
        <p className="mt-6 text-sm text-white/75">
            <span className="font-semibold text-white">{offers.length} live offers</span>{" "}
            from{" "}
            <span className="font-semibold text-white">
                {businesses.length} local businesses
            </span>
            {oneCity ? ` across ${place}` : ""}
        </p>
    );
}

// The hero and listings, for the visitor's city: their choice, or where
// they are. Elsewhere, every live city with a "not here yet" note.
async function VisitorHome() {
    const visitor = await getVisitorContext();
    const [place, places, photos, oneCity] = await Promise.all([
        placeName(visitor.city),
        getLiveCities(),
        cityPhotosFor(visitor.city),
        placeIsOneCity(visitor.city),
    ]);

    return (
        <>

            <section className="relative isolate overflow-hidden">
                <Image
                    src={photos.hero}
                    alt={photos.heroAlt}
                    fill
                    priority
                    sizes="100vw"
                    className="-z-10 object-cover"
                />

                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-ink/90 via-brand-ink/70 to-brand-ink/20" />

                <div className="mx-auto max-w-7xl px-6 py-24 sm:px-10 sm:py-32">
                    <div className="max-w-2xl md:max-w-[47rem]">
                        <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white ring-1 ring-white/20 backdrop-blur">
                            {oneCity ? `${place}'s local offers, in one place` : "Local offers from businesses near you"}
                        </p>

                        <h1 className="mt-6 max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-6xl">
                            Save on the places you love.
                        </h1>

                        <p className="mt-5 max-w-xl text-lg leading-8 text-white/80">
                            Discover offers from local cafés, shops,
                            studios and stays, and support the businesses that
                            make your neighbourhood.
                        </p>

                        <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-[1fr_15rem] md:grid-cols-[1fr_20rem]">
                            <SearchForm
                                action="/offers"
                                placeholder="Try coffee, haircut or pizza"
                                label="Search offers"
                                size="lg"
                            />
                            <LocationSearch places={places} basePath="/explore" current={visitor.city} size="lg" />
                        </div>

                        <Suspense fallback={<p className="mt-6 h-5" />}>
                            <HeroStats city={visitor.city} />
                        </Suspense>
                    </div>
                </div>
            </section>

            <Suspense fallback={<HomeLoading />}>
                <HomeListings city={visitor.city} />
            </Suspense>
        </>
    );
}

// Shown while the visitor's city is worked out. It includes the default
// city's photo so the browser starts loading the biggest image straight
// away; the hero reuses it.
async function HeroLoading() {
    const photos = await cityPhotosFor(null);

    return (
        <>
            <div className="relative isolate h-[34rem] overflow-hidden">
                <Image src={photos.hero} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-ink/90 via-brand-ink/70 to-brand-ink/20" />
            </div>
            <HomeLoading />
        </>
    );
}

// The title and description come from the root layout; this is here for
// the canonical, so a link carrying ?ref= or a campaign tag doesn't look
// like a second home page.
export const metadata: Metadata = {
    alternates: { canonical: "/" },
};

// Who the site belongs to, and the accounts that are also us. This is the
// page a search engine reads to tie them together.
const organisation = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "Organization",
            "@id": `${absoluteUrl("/")}#organisation`,
            name: siteName,
            url: absoluteUrl("/"),
            description: siteDescription,
            logo: {
                "@type": "ImageObject",
                url: absoluteUrl("/brand/promotello-horizontal-primary.svg"),
            },
            sameAs: socialProfiles.map((profile) => profile.url),
        },
        {
            "@type": "WebSite",
            "@id": `${absoluteUrl("/")}#website`,
            name: siteName,
            url: absoluteUrl("/"),
            publisher: { "@id": `${absoluteUrl("/")}#organisation` },
            inLanguage: "en-GB",
        },
    ],
};

export default function HomePage() {
    // Two home pages, one switch. While the directory is hidden this
    // talks to businesses, because they are who we are writing to and
    // a directory with nothing in it is not an argument. Everything
    // below is kept exactly as it was for when it comes back.
    if (!DIRECTORY_ENABLED) {
        return (
            <main className="bg-brand-ink text-brand-paper">
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: jsonLd(organisation) }}
                />

                <Suspense fallback={<PrelaunchLoading />}>
                    <PrelaunchHome />
                </Suspense>
            </main>
        );
    }

    return (
        <main className="bg-brand-paper pb-20 text-brand-ink">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: jsonLd(organisation) }}
            />

            <Suspense fallback={<HeroLoading />}>
                <VisitorHome />
            </Suspense>


            <section className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
                <SectionHeading
                    eyebrow="How it works"
                    title="Three steps to a better deal"
                />

                <div className="mt-8 grid gap-5 md:grid-cols-3">
                    {steps.map((step, index) => {
                        const Icon = step.icon;

                        return (
                            <div
                                key={step.title}
                                className="rounded-2xl border border-brand-ink/10 bg-white p-7"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="flex size-11 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent-text">
                                        <Icon aria-hidden="true" className="size-5" />
                                    </span>
                                    <span className="text-sm font-semibold text-brand-ink/65">
                                        Step {index + 1}
                                    </span>
                                </div>

                                <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
                                <p className="mt-2 leading-7 text-brand-ink/65">{step.description}</p>
                            </div>
                        );
                    })}
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14">
                <div className="flex flex-col items-start gap-6 rounded-3xl bg-brand-accent px-8 py-12 text-brand-on-accent sm:flex-row sm:items-center sm:justify-between sm:px-12">
                    <div>
                        <h2 className="text-3xl font-semibold tracking-tight">
                            Run a local business?
                        </h2>
                        <p className="mt-2 max-w-xl text-white/85">
                            List your business and your first offer for free,
                            and give nearby customers a reason to visit.
                        </p>
                    </div>

                    <Button
                        render={<Link href="/business" />}
                        nativeButton={false}
                        size="lg"
                        className="shrink-0 bg-white text-brand-ink hover:bg-white/90"
                    >
                        List your business
                        <FiArrowRight aria-hidden="true" />
                    </Button>
                </div>
            </section>
        </main>
    );
}
