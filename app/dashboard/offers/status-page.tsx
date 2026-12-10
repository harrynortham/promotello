import { Suspense } from "react";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";

import { chipsFor } from "./page";
import {
    Filters,
    NothingPanel,
    OffersHeader,
} from "./offer-parts";
import { OfferList } from "./offer-list";
import { WalletError } from "./voucher-list";
import type { StatusFilter } from "./voucher-status";
import { getGroupedWallet } from "./wallet";

// The Used and Ran out lists. Mockup 77 only draws Ready, so these
// are the same cards in the spent state it uses for the one offer it
// shows as run out.

const COPY: Record<StatusFilter, { subtitle: string; empty: string; line: string; list: string }> = {
    ready: {
        subtitle: "Grabbed and ready to use.",
        empty: "Nothing ready to use",
        line: "Offers you grab show up here. Nothing of yours is waiting at the moment.",
        list: "Offers ready to use",
    },
    used: {
        subtitle: "The ones you've used.",
        empty: "None used yet",
        line: "When you show an offer and it gets scanned, it moves here.",
        list: "Offers you have used",
    },
    expired: {
        subtitle: "The ones that ended before you got to them.",
        empty: "None have run out",
        line: "An offer that ends before you use it moves here. Nothing of yours has.",
        list: "Offers that ran out",
    },
};

async function StatusVouchers({ status }: { status: StatusFilter }) {
    await connection();

    const copy = COPY[status];
    const { error, groups, counts } = await getGroupedWallet(`/dashboard/offers/${status}`);
    const items = groups[status];

    if (error) return <WalletError />;

    return (
        <>
            <OffersHeader subtitle={copy.subtitle} />

            <Filters chips={chipsFor(counts, status)} />

            {items.length === 0 ? (
                <NothingPanel
                    title={copy.empty}
                    line={copy.line}
                    actions={[{ label: "See what's ready", href: "/dashboard/offers" }]}
                />
            ) : (
                <OfferList items={items} label={copy.list} />
            )}
        </>
    );
}

export function StatusVouchersPage({ status }: { status: StatusFilter }) {
    return (
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6">
            <Suspense
                fallback={
                    <div
                        role="status"
                        aria-label="Loading your offers"
                        className="flex flex-col gap-[18px]"
                    >
                        <Skeleton className="h-16 w-64 rounded-xl" />
                        <Skeleton className="h-11 w-72 rounded-full" />

                        {/* The shape of the page under it: cards,
                            three across where they will be (220). */}
                        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-6">
                            {[1, 2, 3].map((card) => (
                                <Skeleton key={card} className="h-[260px] rounded-[20px]" />
                            ))}
                        </div>
                    </div>
                }
            >
                <StatusVouchers status={status} />
            </Suspense>
        </div>
    );
}
