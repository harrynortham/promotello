import { redirect } from "next/navigation";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { Suspense } from "react";
import type { Metadata } from "next";

import { VisitorLoading } from "@/components/visitor-city";
import { getVisitorContext } from "@/lib/visitor";
import { OffersListing, offersMetadata } from "./offers-listing";

export async function generateMetadata(): Promise<Metadata> {
    return offersMetadata(null);
}

type PageProps = {
    searchParams: Promise<{
        search?: string;
        category?: string;
        area?: string;
        type?: string;
        sort?: string;
        show?: string;
    }>;
};

async function VisitorOffers({ searchParams }: PageProps) {
    const visitor = await getVisitorContext();

    return (
        <>
            <OffersListing city={visitor.city} searchParams={searchParams} />
        </>
    );
}

// Offers in the visitor's city (their choice, or where they are), or in
// every live city. /offers/<city> always shows that city.
export default function OffersPage(props: PageProps) {
    // Hidden with the rest of the directory (lib/features.ts). Home
    // rather than a 404: somebody who followed an old link has not done
    // anything wrong, and the home page is where we would rather they
    // were.
    if (!DIRECTORY_ENABLED) redirect("/");
    return (
        <Suspense fallback={<VisitorLoading />}>
            <VisitorOffers {...props} />
        </Suspense>
    );
}
