import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RememberCity } from "@/components/remember-city";
import { getLiveCity } from "@/lib/cities";
import { CategoryContent, CategoryLoading, categoryMetadata } from "../category-content";

type PageProps = {
    params: Promise<{ slug: string; city: string }>;
    searchParams: Promise<{ sub?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
    const { slug, city: citySlug } = await params;
    const city = await getLiveCity(citySlug);
    return city
        ? categoryMetadata(slug, city, (await searchParams).sub)
        : { title: "Location not found", robots: { index: false } };
}

async function CityCategory({ params, searchParams }: PageProps) {
    const { slug, city: citySlug } = await params;
    const city = await getLiveCity(citySlug);

    if (!city) {
        notFound();
    }

    return (
        <>
            <RememberCity slug={city.slug} />
            <CategoryContent slug={slug} city={city} searchParams={searchParams} />
        </>
    );
}

// A category or subcategory in one city, e.g. /categories/food-drink/bristol
// or /categories/cafes-coffee/bristol.
export default function CityCategoryPage(props: PageProps) {
    return (
        <main className="min-h-screen bg-brand-paper pb-24 pt-8 text-brand-ink">
            <Suspense fallback={<CategoryLoading />}>
                <CityCategory {...props} />
            </Suspense>
        </main>
    );
}
