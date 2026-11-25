import { redirect } from "next/navigation";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { Suspense } from "react";
import type { Metadata } from "next";

import { getVisitorContext } from "@/lib/visitor";
import { CategoryContent, CategoryLoading, categoryMetadata } from "./category-content";

type PageProps = {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ sub?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
    return categoryMetadata((await params).slug, null, (await searchParams).sub);
}

// The category in the visitor's city, or in every live city.
// /categories/<category>/<city> always shows that city.
async function VisitorCategory({ params, searchParams }: PageProps) {
    const [{ slug }, visitor] = await Promise.all([params, getVisitorContext()]);

    return (
        <>
            <div className="pt-8">
                <CategoryContent slug={slug} city={visitor.city} searchParams={searchParams} />
            </div>
        </>
    );
}

export default function CategoryPage(props: PageProps) {
    // Hidden with the rest of the directory (lib/features.ts). Home
    // rather than a 404: somebody who followed an old link has not done
    // anything wrong, and the home page is where we would rather they
    // were.
    if (!DIRECTORY_ENABLED) redirect("/");
    return (
        <main className="min-h-screen bg-brand-paper pb-24 text-brand-ink">
            <Suspense fallback={<div className="pt-8"><CategoryLoading /></div>}>
                <VisitorCategory {...props} />
            </Suspense>
        </main>
    );
}
