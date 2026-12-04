import { Suspense } from "react";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/skeleton";

import { chipsFor } from "./page";
import {
    Filters,
    GrabbedOffer,
    NothingPanel,
    OffersHeader,
    SpentOffer,
} from "./offer-parts";
import { WalletError } from "./voucher-list";
import type { StatusFilter } from "./voucher-status";
import { getGroupedWallet } from "./wallet";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// The Used and Ran out lists. Mockup 77 only draws Ready, so these
// are the same tickets in the spent style it uses for the one offer
// it shows as run out.

const WHEN = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: DEFAULT_TIME_ZONE,
});

const COPY: Record<StatusFilter, { subtitle: string; empty: string; line: string }> = {
    ready: {
        subtitle: "Grabbed and ready to use.",
        empty: "Nothing ready to use",
        line: "Offers you grab show up here. Nothing of yours is waiting at the moment.",
    },
    used: {
        subtitle: "The ones you've used.",
        empty: "None used yet",
        line: "When you show an offer and it gets scanned, it moves here.",
    },
    expired: {
        subtitle: "The ones that ended before you got to them.",
        empty: "None have run out",
        line: "An offer that ends before you use it moves here. Nothing of yours has.",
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
                <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 lg:grid-cols-2">
                    {items.map(({ voucher }) =>
                        status === "ready" ? (
                            <GrabbedOffer
                                key={voucher.id}
                                placeName={voucher.business?.name ?? "Promotello"}
                                title={voucher.offer?.title ?? "Your offer"}
                                when={voucher.offer?.availability ?? null}
                                href={`/dashboard/offers/${voucher.id}`}
                            />
                        ) : (
                            <SpentOffer
                                key={voucher.id}
                                placeName={voucher.business?.name ?? "Promotello"}
                                title={voucher.offer?.title ?? "Your offer"}
                                ended={
                                    status === "used"
                                        ? voucher.usedAt
                                            ? `Used ${WHEN.format(new Date(voucher.usedAt))}.`
                                            : "Used."
                                        : voucher.offer?.expiresAt
                                          ? `Ended ${WHEN.format(new Date(voucher.offer.expiresAt))}.`
                                          : "Ended."
                                }
                                href={`/dashboard/offers/${voucher.id}`}
                            />
                        ),
                    )}
                </ul>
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
                        <Skeleton className="h-36 rounded-[20px]" />
                    </div>
                }
            >
                <StatusVouchers status={status} />
            </Suspense>
        </div>
    );
}
