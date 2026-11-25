import { redirect } from "next/navigation";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { Suspense } from "react";
import type { Metadata } from "next";

import { VisitorLoading } from "@/components/visitor-city";
import { getVisitorContext } from "@/lib/visitor";
import { BusinessesListing, businessesMetadata } from "./businesses-listing";

export async function generateMetadata(): Promise<Metadata> {
    return businessesMetadata(null);
}

type PageProps = {
    searchParams: Promise<{ search?: string; category?: string; area?: string; show?: string }>;
};

async function VisitorBusinesses({ searchParams }: PageProps) {
    const visitor = await getVisitorContext();

    return (
        <>
            <BusinessesListing city={visitor.city} searchParams={searchParams} />
        </>
    );
}

// Businesses in the visitor's city, or in every live city.
// /businesses/<city> always shows that city.
export default function BusinessesPage(props: PageProps) {
    // Hidden with the rest of the directory (lib/features.ts). Home
    // rather than a 404: somebody who followed an old link has not done
    // anything wrong, and the home page is where we would rather they
    // were.
    if (!DIRECTORY_ENABLED) redirect("/");
    return (
        <Suspense fallback={<VisitorLoading />}>
            <VisitorBusinesses {...props} />
        </Suspense>
    );
}
