import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";

import {
    Filters,
    NothingPanel,
    OffersHeader,
    WantMore,
    type Chip,
} from "./offer-parts";
import { OfferList } from "./offer-list";
import { WalletError } from "./voucher-list";
import { getGroupedWallet } from "./wallet";
export const metadata: Metadata = {
    title: "Your offers",
};

export function chipsFor(
    counts: { ready: number; used: number; expired: number },
    here: "ready" | "used" | "expired",
): Chip[] {
    return [
        { label: "Ready", href: "/dashboard/offers", count: counts.ready, here: here === "ready" },
        { label: "Used", href: "/dashboard/offers/used", count: counts.used, here: here === "used" },
        {
            label: "Ran out",
            href: "/dashboard/offers/ran-out",
            count: counts.expired,
            here: here === "expired",
        },
    ];
}

async function Offers() {
    await connection();


    const { error, total, groups, counts } = await getGroupedWallet("/dashboard/offers");

    if (error) return <WalletError />;

    // 157: never grabbed one. No filters, because there is nothing to
    // filter, and a tip about where offers come from.
    if (total === 0) {
        return (
            <>
                <OffersHeader subtitle="The ones you grab wait here until you use them." />

                <NothingPanel
                    title="No offers yet"
                    line="When a place you follow drops an offer, grab it and it lands here, ready to show when you pay."
                    actions={[{ label: "See places you follow", href: "/dashboard/places" }]}
                />

                <section className="flex max-w-[560px] flex-col gap-2.5 rounded-[22px] bg-[#E8E2D3] p-[18px]">
                    <span className="font-heading text-[19px] font-extrabold">
                        Spotted a poster?
                    </span>

                    <span className="text-[15px] leading-[1.5] text-[#4F4A42]">
                        Point your phone&apos;s camera at its QR code. The offer opens, and one
                        tap grabs it.
                    </span>
                </section>
            </>
        );
    }

    const ready = [...groups.ready, ...groups.unavailable];
    const ranOut = groups.expired;

    return (
        <>
            <OffersHeader
                subtitle={
                    ready.length > 0
                        ? "Grabbed and ready to use."
                        : "Nothing waiting right now."
                }
            />

            <Filters chips={chipsFor(counts, "ready")} />

            {ready.length > 0 ? (
                <OfferList items={ready} label="Offers ready to use" />
            ) : (
                /* 158: nothing ready, but there is a history to look at. */
                <NothingPanel
                    title="Nothing ready to use"
                    line="Offers you grab show up here. Nothing of yours is waiting at the moment."
                    actions={[
                        { label: "See what's new", href: "/notifications" },
                        {
                            label: "Look at the ones you've used",
                            href: "/dashboard/offers/used",
                            quiet: true,
                        },
                    ]}
                />
            )}

            {/* 77 shows what just ran out under what is ready, so a
                person sees what they missed without going looking. */}
            {ranOut.length > 0 && (
                <>
                    <h2 className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                        Ran out
                    </h2>

                    {/* The first two, as it has always shown: this
                        is the tail of the ready page, and the Ran out
                        page is where the rest of them live. */}
                    <OfferList items={ranOut.slice(0, 2)} label="Offers that ran out" />
                </>
            )}

            {ready.length > 0 && <WantMore />}
        </>
    );
}

function OffersLoading() {
    return (
        // Ink tints, not Skeleton's own bg-muted: this page is cream.
        <div role="status" aria-label="Loading your offers" className="flex flex-col gap-[18px]">
            <div className="flex flex-col gap-1.5 lg:gap-1">
                <Skeleton className="h-[60px] w-64 rounded-xl bg-brand-ink/10" />
                <Skeleton className="h-[27px] w-80 max-w-full rounded-lg bg-brand-ink/10" />
            </div>

            {/* Ready, Used, Ran out. */}
            <Skeleton className="h-11 w-72 rounded-full bg-brand-ink/10" />

            {/* Card-shaped, and three across where the cards are
                (220): a pair of bars turned into a grid of cards as
                the page landed. */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-6">
                {[1, 2, 3].map((card) => (
                    <Skeleton key={card} className="h-[275px] rounded-[20px] bg-brand-ink/10" />
                ))}
            </div>
        </div>
    );
}

export default function OffersPage() {
    return (
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6">
            <Suspense fallback={<OffersLoading />}>
                <Offers />
            </Suspense>
        </div>
    );
}
