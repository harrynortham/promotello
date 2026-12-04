import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";

import {
    Filters,
    GrabbedOffer,
    NothingPanel,
    OffersHeader,
    SpentOffer,
    WantMore,
    type Chip,
} from "./offer-parts";
import { WalletError } from "./voucher-list";
import { getGroupedWallet } from "./wallet";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export const metadata: Metadata = {
    title: "Your offers",
};

const ENDED = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: DEFAULT_TIME_ZONE,
});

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
                <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 lg:grid-cols-2">
                    {ready.map(({ voucher }) => (
                        <GrabbedOffer
                            key={voucher.id}
                            placeName={voucher.business?.name ?? "Promotello"}
                            title={voucher.offer?.title ?? "Your offer"}
                            when={voucher.offer?.availability ?? null}
                            href={`/dashboard/offers/${voucher.id}`}
                        />
                    ))}
                </ul>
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

                    <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 lg:grid-cols-2">
                        {ranOut.slice(0, 2).map(({ voucher }) => (
                            <SpentOffer
                                key={voucher.id}
                                placeName={voucher.business?.name ?? "Promotello"}
                                title={voucher.offer?.title ?? "Your offer"}
                                ended={
                                    voucher.offer?.expiresAt
                                        ? `Ended ${ENDED.format(new Date(voucher.offer.expiresAt))}.`
                                        : "Ended."
                                }
                                href={`/dashboard/offers/${voucher.id}`}
                            />
                        ))}
                    </ul>
                </>
            )}

            {ready.length > 0 && <WantMore />}
        </>
    );
}

function OffersLoading() {
    return (
        <div role="status" aria-label="Loading your offers" className="flex flex-col gap-[18px]">
            <Skeleton className="h-16 w-64 rounded-xl" />
            <Skeleton className="h-11 w-72 rounded-full" />
            <Skeleton className="h-44 rounded-[20px]" />
            <Skeleton className="h-44 rounded-[20px]" />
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
