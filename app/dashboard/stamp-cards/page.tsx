import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";
import { cardsOnTheGoLine } from "@/lib/customer-home";
import { byNextReward } from "./cards";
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

async function Cards() {
    await connection();

    const { groups, counts } = await getGroupedCards("/dashboard/stamp-cards");

    // 76: one list, full ones first, then the rest nearest to full.
    // byNextReward already puts a ready card above a part-filled one
    // and sorts the rest by how close they are.
    const onTheGo = [...groups.ready, ...groups.collecting].sort(byNextReward);

    if (counts.finished === 0 && onTheGo.length === 0) {
        // 159: never added one.
        return (
            <>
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
                <CardsHeader subtitle={cardsOnTheGoLine(0, counts.finished)} />

                <NothingPanel
                    title="No cards on the go"
                    line="Add one at a place you go to and it starts collecting."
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
            <CardsHeader subtitle={cardsOnTheGoLine(onTheGo.length, counts.finished)} />

            <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 lg:grid-cols-2">
                {onTheGo.map((card) => (
                    <CardTile key={card.id} card={card} />
                ))}
            </ul>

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
        <div role="status" aria-label="Loading your stamp cards" className="flex flex-col gap-[18px]">
            <Skeleton className="h-16 w-64 rounded-xl" />
            <Skeleton className="h-72 rounded-[26px]" />
            <Skeleton className="h-72 rounded-[26px]" />
        </div>
    );
}

export default function StampCardsPage() {
    return (
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6">
            <Suspense fallback={<CardsLoading />}>
                <Cards />
            </Suspense>
        </div>
    );
}
