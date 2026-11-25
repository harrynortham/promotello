import { redirect } from "next/navigation";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { Suspense } from "react";
import type { Metadata } from "next";

import { VisitorLoading } from "@/components/visitor-city";
import { getVisitorContext } from "@/lib/visitor";
import { ExploreListing, exploreMetadata } from "./explore-listing";

export async function generateMetadata(): Promise<Metadata> {
    return exploreMetadata(null);
}

type PageProps = { searchParams: Promise<{ area?: string }> };

async function VisitorExplore({ searchParams }: PageProps) {
    const visitor = await getVisitorContext();

    return (
        <>
            <ExploreListing city={visitor.city} searchParams={searchParams} />
        </>
    );
}

// Neighbourhoods in the visitor's city, or in every live city.
// /explore/<city> always shows that city.
export default function ExplorePage(props: PageProps) {
    // Hidden with the rest of the directory (lib/features.ts). Home
    // rather than a 404: somebody who followed an old link has not done
    // anything wrong, and the home page is where we would rather they
    // were.
    if (!DIRECTORY_ENABLED) redirect("/");
    return (
        <Suspense fallback={<VisitorLoading />}>
            <VisitorExplore {...props} />
        </Suspense>
    );
}
