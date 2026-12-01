import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { EmptyState, ShowMore } from "@/components/listing-ui";
import { StampCardCardsLive } from "@/components/stamp-cards-live";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { pageOf } from "@/lib/listing-filters";
import { sortCards } from "@/lib/stamp-card-state";

import { getGroupedCards } from "./stamp-card-wallet";
import { StampCardCardGrid, StampCardFilter } from "./wallet";

export const metadata: Metadata = {
    title: "My stamp cards",
};

type PageProps = {
    searchParams: Promise<{ joined?: string; show?: string }>;
};

// A screenful at a time: somebody with thirty cards should not be
// handed thirty, and pressing for more keeps their place.
const PER_SCREEN = 8;

function LoadingState() {
    return (
        <div>
            <div className="mx-auto max-w-6xl">
                <Skeleton className="h-10 w-64 rounded-lg" />
                <div className="mt-8 grid gap-5 md:grid-cols-2">
                    <Skeleton className="h-96 rounded-xl" />
                    <Skeleton className="h-96 rounded-xl" />
                </div>
            </div>
        </div>
    );
}

async function StampCardCardsContent({ searchParams }: PageProps) {
    await connection();

    const { joined, show } = await searchParams;
    const { userId, origin, total, cards, counts } = await getGroupedCards("/dashboard/stamp-cards");

    // One list, in the order somebody would put them in themselves: the
    // rewards they can claim, then the cards closest to one, then the
    // ones they can no longer collect on.
    const page = pageOf(sortCards(cards), show, PER_SCREEN);

    return (
        <div className="text-brand-ink">
            {/* A card arriving, or one finishing: both change the list
                rather than a card in it. */}
            <StampCardCardsLive userId={userId} />

            <div className="mx-auto max-w-6xl">
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-accent-text">Your wallet</p>
                        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">My stamp cards</h1>
                        <p className="mt-2 max-w-2xl text-brand-ink/65">
                            Show your card when you pay. Staff scan the code to add a stamp.
                            Rewards you can claim are first.
                        </p>
                    </div>

                    {total > 0 && <StampCardFilter active="all" counts={counts} />}
                </div>

                {joined && (
                    <Alert kind="success" className="mt-8">
                        <AlertTitle>You&apos;ve joined</AlertTitle>
                        <AlertDescription>
                            Your card is below. Tip: add this page to your home screen so it&apos;s one tap away when you pay.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="mt-8">
                    {total === 0 ? (
                        <EmptyState
                            title="No stamp cards yet"
                            description="Look for the stamp card on a business's page and join it to start collecting stamps."
                            href="/businesses"
                            linkLabel="Find businesses"
                        />
                    ) : (
                        <>
                            <StampCardCardGrid cards={page.shown} origin={origin} joined={joined} />

                            <ShowMore
                                shown={page.shown.length}
                                total={page.total}
                                paged={page.paged}
                                capped={page.capped}
                                nextHref={page.more ? `/dashboard/stamp-cards?show=${page.more}` : null}
                                noun="cards"
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function StampCardCardsPage(props: PageProps) {
    return (
        <Suspense fallback={<LoadingState />}>
            <StampCardCardsContent {...props} />
        </Suspense>
    );
}
