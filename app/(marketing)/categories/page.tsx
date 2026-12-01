import { redirect } from "next/navigation";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { FiArrowRight } from "react-icons/fi";

import { LocationSearch } from "@/components/location-search";
import { Skeleton } from "@/components/ui/skeleton";
import { VisitorLoading } from "@/components/visitor-city";
import { isInCategory } from "@/lib/categories";
import { getLiveCities, placeIsOneCity, placeName, type City } from "@/lib/cities";
import {
    categoryImage,
    getCategories,
    getLiveOffers,
    offerCountsByCategory,
} from "@/lib/listings";
import { getVisitorContext } from "@/lib/visitor";

export const metadata: Metadata = {
    title: "Categories",
    description:
        "Browse local offers by category: food and drink, things to do, shopping, health and beauty, services and places to stay.",
    alternates: { canonical: "/categories" },
};

function CategoriesLoading() {
    return (
        <div className="grid gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
                <Skeleton key={item} className="h-96 rounded-3xl" />
            ))}
        </div>
    );
}

async function CategoryGrid({ city }: { city: City | null }) {
    await connection();

    const [groups, offers] = await Promise.all([getCategories(), getLiveOffers(city?.id)]);
    const counts = offerCountsByCategory(offers, groups);
    // Keeps the visitor in their city as they go deeper.
    const suffix = city ? `/${city.slug}` : "";

    return (
        <div className="grid gap-6 md:grid-cols-2">
            {groups.map((group) => {
                const count = counts[group.slug] ?? 0;
                const withOffers = group.subcategories.filter((sub) =>
                    offers.some((offer) => isInCategory(offer.categoryId, sub.slug, groups)),
                );

                return (
                    <article
                        key={group.id}
                        className="group relative flex flex-col overflow-hidden rounded-3xl border border-brand-ink/10 bg-white shadow-sm transition hover:shadow-lg"
                    >
                        <div className="relative aspect-[16/8] overflow-hidden bg-brand-ink">
                            <Image
                                src={categoryImage(group)}
                                alt=""
                                fill
                                sizes="(min-width: 768px) 50vw, 100vw"
                                className="object-cover transition duration-500 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/80 via-transparent to-transparent" />

                            <div className="absolute bottom-0 left-0 flex w-full items-end justify-between gap-4 p-6 text-white">
                                <h2 className="text-3xl font-semibold tracking-tight">
                                    <Link href={`/categories/${group.slug}${suffix}`} className="hover:underline">
                                        {group.name}
                                    </Link>
                                </h2>

                                <span className="shrink-0 rounded-full bg-white/95 px-3 py-1 text-sm font-semibold text-brand-ink">
                                    {count} {count === 1 ? "offer" : "offers"}
                                </span>
                            </div>
                        </div>

                        {/* The whole tile opens the category. The name above is the
                            link for keyboards and screen readers. */}
                        <Link
                            href={`/categories/${group.slug}${suffix}`}
                            aria-hidden="true"
                            tabIndex={-1}
                            className="absolute inset-0"
                        />

                        <div className="flex flex-1 flex-col p-6">
                            {group.description && (
                                <p className="leading-7 text-brand-ink/70">{group.description}</p>
                            )}

                            <div className="relative z-10 mt-5 flex flex-wrap gap-2">
                                {group.subcategories.map((sub) => {
                                    const active = withOffers.includes(sub);

                                    return (
                                        <Link
                                            key={sub.id}
                                            href={`/categories/${sub.slug}${suffix}`}
                                            className={`rounded-full border px-3 py-1.5 text-sm transition ${active
                                                ? "border-brand-ink/15 bg-brand-paper text-brand-ink hover:border-brand-accent-text hover:text-brand-accent-text"
                                                : "border-transparent bg-brand-ink/[0.04] text-brand-ink/65 hover:text-brand-ink"
                                                }`}
                                        >
                                            {sub.name}
                                        </Link>
                                    );
                                })}
                            </div>

                            <p className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink group-hover:text-brand-accent-text">
                                Explore {group.name.toLowerCase()}
                                <FiArrowRight aria-hidden="true" />
                            </p>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}

async function Categories({ city }: { city: City | null }) {
    const [place, places, oneCity] = await Promise.all([placeName(city), getLiveCities(), placeIsOneCity(city)]);

    return (
        <main className="min-h-screen bg-brand-paper pb-24 text-brand-ink">
            <section className="mx-auto max-w-7xl px-6 py-10 text-center sm:px-10 sm:py-14">
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-accent-text">
                    Browse by category
                </p>

                <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
                    Find something you&apos;ll love.
                </h1>

                <p className="mx-auto mt-5 max-w-2xl text-lg text-brand-ink/65">
                    From a morning coffee to a night away, explore offers from
                    local businesses{oneCity ? ` in ${place}` : ""} by the things you enjoy.
                </p>

                {places.length > 1 && (
                    <div className="mx-auto mt-8 max-w-md text-left">
                        <LocationSearch places={places} basePath="/offers" current={city} size="lg" />
                    </div>
                )}
            </section>

            <section className="mx-auto max-w-7xl px-6 sm:px-10">
                <Suspense fallback={<CategoriesLoading />}>
                    <CategoryGrid city={city} />
                </Suspense>
            </section>
        </main>
    );
}

// The categories in the visitor's city: their choice, or where they are.
async function VisitorCategories() {
    const visitor = await getVisitorContext();

    return (
        <>
            <Categories city={visitor.city} />
        </>
    );
}

export default function CategoriesPage() {
    // Hidden with the rest of the directory (lib/features.ts). Home
    // rather than a 404: somebody who followed an old link has not done
    // anything wrong, and the home page is where we would rather they
    // were.
    if (!DIRECTORY_ENABLED) redirect("/");
    return (
        <Suspense fallback={<VisitorLoading />}>
            <VisitorCategories />
        </Suspense>
    );
}
