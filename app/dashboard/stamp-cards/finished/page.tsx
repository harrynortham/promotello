import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { ShowMore } from "@/components/listing-ui";
import { StampCardCardsLive } from "@/components/stamp-cards-live";
import { Skeleton } from "@/components/ui/skeleton";
import { pageOf } from "@/lib/listing-filters";
import { CardTile, CardsHeader, NothingPanel } from "../card-parts";
import { getGroupedCards } from "../stamp-card-wallet";

export const metadata: Metadata = {
    title: "Stamp cards you've finished",
};

const PER_SCREEN = 8;

// 76 and 160 do not draw this list, so it is built in their tile
// style with one thing added: a finished card is visibly done rather
// than looking like one you could still collect on. The card's own
// finished styling does that -- it is the same component.
async function Finished({ show }: { show?: string }) {
    await connection();

    const { groups, userId } = await getGroupedCards("/dashboard/stamp-cards/finished");
    const page = pageOf(groups.finished, show, PER_SCREEN);

    return (
        <>
            <StampCardCardsLive userId={userId} everyChange />

            <CardsHeader
                subtitle={
                    groups.finished.length === 0
                        ? "Nothing finished yet."
                        : "Rewards you have had. Kept so you can see where you have been."
                }
                title="Finished"
            />

            {groups.finished.length === 0 ? (
                <NothingPanel
                    title="Nothing finished yet"
                    line="When you fill a card and claim what it gives you, it moves here."
                    actions={[
                        {
                            label: "See the cards you're collecting",
                            href: "/dashboard/stamp-cards",
                        },
                    ]}
                />
            ) : (
                <>
                    <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 lg:grid-cols-2 lg:gap-6">
                        {page.shown.map((card) => (
                            <CardTile key={card.id} card={card} finished />
                        ))}
                    </ul>

                    <ShowMore
                        shown={page.shown.length}
                        total={groups.finished.length}
                        paged={groups.finished.length > PER_SCREEN}
                        nextHref={
                            page.more
                                ? `/dashboard/stamp-cards/finished?show=${page.more}`
                                : null
                        }
                        noun="cards"
                    />
                </>
            )}

            <Link
                href="/dashboard/stamp-cards"
                className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold underline underline-offset-4"
            >
                Back to the ones on the go
            </Link>
        </>
    );
}

export default async function FinishedPage({
    searchParams,
}: {
    searchParams: Promise<{ show?: string }>;
}) {
    const { show } = await searchParams;

    return (
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6">
            <Suspense
                fallback={
                    <div role="status" aria-label="Loading your finished cards" className="flex flex-col gap-[18px]">
                        <Skeleton className="h-16 w-64 rounded-xl" />
                        <Skeleton className="h-72 rounded-[26px]" />
                    </div>
                }
            >
                <Finished show={show} />
            </Suspense>
        </div>
    );
}
