import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { ShowMore } from "@/components/listing-ui";
import { StampCardCardsLive } from "@/components/stamp-cards-live";
import { Skeleton } from "@/components/ui/skeleton";
import { pageOf } from "@/lib/listing-filters";
import { cardsOnTheGoLine } from "@/lib/customer-home";
import { byLatestStamp } from "./cards";
import {
    CardTile,
    CardsHeader,
    HowYouGetAStamp,
    NothingPanel,
    SpottedAPoster,
} from "./card-parts";
import { getGroupedCards } from "./stamp-card-wallet";

export const metadata: Metadata = {
    title: "Stamp cards",
};

// A screenful at a time: somebody with thirty cards should not be
// handed thirty, and pressing for more keeps their place.
const PER_SCREEN = 8;

async function Cards({ show }: { show?: string }) {
    await connection();


    const { groups, counts, userId } = await getGroupedCards("/dashboard/stamp-cards");

    // 76: one list, a reward waiting first, then the card they used
    // most recently -- the one they are in the middle of.
    const onTheGo = [...groups.ready, ...groups.collecting].sort(byLatestStamp);
    const page = pageOf(onTheGo, show, PER_SCREEN);

    if (counts.finished === 0 && onTheGo.length === 0) {
        // 159: never added one.
        return (
            <>
                <StampCardCardsLive userId={userId} everyChange />

                <CardsHeader subtitle={cardsOnTheGoLine(0, 0)} />

                <NothingPanel
                    title="No stamp cards yet"
                    line="When a place has a stamp card, add it and it lives here. No paper card to lose."
                    actions={[{ label: "See places you follow", href: "/dashboard/places" }]}
                />

                <SpottedAPoster />
            </>
        );
    }

    if (onTheGo.length === 0) {
        // 160: finished some, none on the go.
        return (
            <>
                <StampCardCardsLive userId={userId} everyChange />

                <CardsHeader subtitle={cardsOnTheGoLine(0, counts.finished)} />

                <NothingPanel
                    title="No cards on the go"
                    line="You&apos;ve finished every card you had. When a place you follow starts a new one, you can add it from their page."
                    actions={[
                        { label: "See places you follow", href: "/dashboard/places" },
                        {
                            label: "Look at the ones you've finished",
                            href: "/dashboard/stamp-cards/finished",
                            quiet: true,
                        },
                    ]}
                />

                <HowYouGetAStamp />
            </>
        );
    }

    return (
        <>
            <StampCardCardsLive userId={userId} everyChange />

            <CardsHeader subtitle={cardsOnTheGoLine(onTheGo.length, counts.finished)} />

            {/* Three across on a desktop, each aligned to the top of
                its row, because a full card and a new one are not the
                same height (221). */}
            <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-3 lg:items-start lg:gap-6">
                {page.shown.map((card) => (
                    <CardTile key={card.id} card={card} />
                ))}
            </ul>

            <ShowMore
                shown={page.shown.length}
                total={onTheGo.length}
                paged={onTheGo.length > PER_SCREEN}
                nextHref={page.more ? `/dashboard/stamp-cards?show=${page.more}` : null}
                noun="cards"
            />

            <HowYouGetAStamp />

            {/* 76 draws no filters, so the finished ones need a way
                through from here rather than a tab nobody sees. */}
            {counts.finished > 0 && (
                <Link
                    href="/dashboard/stamp-cards/finished"
                    className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold underline underline-offset-4"
                >
                    Look at the ones you&apos;ve finished ({counts.finished})
                </Link>
            )}
        </>
    );
}

function CardsLoading() {
    return (
        // Ink tints, not Skeleton's own bg-muted: this page is cream.
        <div role="status" aria-label="Loading your stamp cards" className="flex flex-col gap-[18px]">
            {/* The heading and the line under it, which says how many
                are on the go. */}
            <div className="flex flex-col gap-1.5 lg:gap-1">
                <Skeleton className="h-[60px] w-64 rounded-xl bg-brand-ink/10" />
                <Skeleton className="h-[27px] w-80 max-w-full rounded-lg bg-brand-ink/10" />
            </div>

            {/* The shape of the page under it: cards, three across
                where they will be (221). */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-6">
                {[1, 2, 3].map((card) => (
                    <Skeleton key={card} className="h-[369px] rounded-[26px] bg-brand-ink/10" />
                ))}
            </div>

            {/* "How you get a stamp", which is always under them. */}
            <Skeleton className="h-[120px] max-w-[560px] rounded-[22px] bg-brand-ink/10" />
        </div>
    );
}

export default async function StampCardsPage({
    searchParams,
}: {
    searchParams: Promise<{ show?: string }>;
}) {
    const { show } = await searchParams;

    return (
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6">
            <Suspense fallback={<CardsLoading />}>
                <Cards show={show} />
            </Suspense>
        </div>
    );
}
