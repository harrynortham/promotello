import Link from "next/link";

import { OfferCard } from "@/components/cards/offer-card";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/lib/shop-initials";

import type { StatusedVoucher } from "./voucher-status";

// The customer's offers, as cards (77 phone, 220 desktop).
//
// Every one is the shared OfferCard: these pages drew three cards of
// their own before -- an ink box here, a cream box there, a third in
// voucher-list.tsx that nothing rendered any more -- and none of them
// had the band, the tear or the status label the one design has.

const LINE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

// What the card says under the headline: when it can be used while it
// is live, and when it stopped once it is spent.
function lineFor({ voucher, status }: StatusedVoucher) {
    if (status === "used") {
        return voucher.usedAt ? `Used ${LINE.format(new Date(voucher.usedAt))}.` : "Used.";
    }

    if (status === "expired") {
        return voucher.offer?.expiresAt
            ? `Ended ${LINE.format(new Date(voucher.offer.expiresAt))}.`
            : "Ended.";
    }

    const when = voucher.offer?.availability?.trim();
    const ends = voucher.offer?.expiresAt
        ? `Ends ${LINE.format(new Date(voucher.offer.expiresAt))}.`
        : null;

    // "Pop in before 11, weekdays. Ends Sunday." -- two sentences,
    // which is how 77 reads them. The availability is written by the
    // business and mostly arrives without a full stop, so joining on
    // a space alone gave "Tue-Thu, from 5pm Ends 13 January."
    const said = when ? (/[.!?]$/.test(when) ? when : `${when}.`) : null;

    return [said, ends].filter(Boolean).join(" ") || null;
}

const STATUS = {
    ready: "Ready to use",
    unavailable: "Ready to use",
    used: "Used",
    expired: "Ended",
} as const;

export function OfferList({ items, label }: { items: StatusedVoucher[]; label?: string }) {
    return (
        <ul
            aria-label={label}
            // One a row on a phone, three on a desktop, each aligned
            // to the top of its row (220).
            className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-3 lg:items-start lg:gap-6"
        >
            {items.map((item) => {
                const { voucher, status } = item;
                const place = voucher.business;
                const spent = status === "used" || status === "expired";

                return (
                    <li key={voucher.id}>
                        <OfferCard
                            use="list"
                            state={status === "used" ? "used" : status === "expired" ? "ended" : "grabbed"}
                            colour={place?.accent}
                            place={{
                                name: place?.name ?? "Promotello",
                                initials: initialsOf(place?.name ?? "Promotello"),
                                href: place?.handle ? `/@${place.handle}` : undefined,
                            }}
                            headline={voucher.offer?.title ?? "Your offer"}
                            line={lineFor(item)}
                            status={STATUS[status]}
                            // The one thing a ready offer asks for.
                            // Spent ones keep the card's own line and
                            // no button, which is what 214 draws.
                            action={
                                spent ? undefined : (
                                    <Button
                                        variant="ink"
                                        render={<Link href={`/dashboard/offers/${voucher.id}`} />}
                                        nativeButton={false}
                                        block
                                    >
                                        Show it when you pay
                                    </Button>
                                )
                            }
                        />
                    </li>
                );
            })}
        </ul>
    );
}
