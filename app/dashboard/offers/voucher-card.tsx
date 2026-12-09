"use client";

import Link from "next/link";
import { useState } from "react";
import { FiClock, FiCopy, FiMapPin } from "react-icons/fi";

import { Tear } from "@/components/cards/parts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { VoucherQr } from "@/components/voucher-qr";
import {
    CARD_BODY,
    CARD_INK,
    CARD_NOTE,
    CARD_QUIET,
    CARD_TEAR_PAGE,
    cardColourOf,
} from "@/lib/card-design";
import { formatSchedule } from "@/lib/schedule";
import { initialsOf } from "@/lib/shop-initials";
import { businessPath } from "@/lib/slugs";
import { readableInk } from "@/lib/stamp-card-design";

import type { VoucherStatus, WalletRedemption } from "./voucher-status";

// One offer as the customer holds it (mockups 200 to 202): the band in
// the place's colour, the offer under it, then the tear and the QR.
//
// The same design as every other card (214), at this page's own scale:
// a voucher is a hero on a page of its own rather than a card in a
// column, so the sizes are px and the colours, the off-white and the
// tear come from lib/card-design.ts.
//
// Everything below the card is the detail somebody wants once they
// have shown it: when it runs, what it covers, where the place is.

const statusLabels: Record<VoucherStatus, string> = {
    ready: "Ready to use",
    used: "Used",
    expired: "Ended",
    unavailable: "Check availability",
};

// What the card says under the QR, in the words of whoever is reading
// it rather than ours.
const statusLines: Record<VoucherStatus, string> = {
    ready: "Staff scan it, or type the code.",
    used: "The place has marked this one used.",
    expired: "The offer has ended, so this can't be used.",
    unavailable: "We can't check this one right now. Ask the place, or get in touch.",
};

function formatDate(value: string | null) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
}

export function VoucherCard({
    redemption,
    status,
}: {
    redemption: WalletRedemption;
    status: VoucherStatus;
}) {
    const [copyMessage, setCopyMessage] = useState("");

    const offer = redemption.offer;
    const business = redemption.business;
    const isReady = status === "ready";

    const accent = cardColourOf(business?.accent);
    const words = readableInk(accent);
    const placeHref = business
        ? business.handle
            ? `/@${business.handle}`
            : businessPath({ slug: business.slug })
        : null;

    const directionsUrl = business?.address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.address)}`
        : null;

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(redemption.code);
            setCopyMessage("Code copied.");
        } catch {
            setCopyMessage("Couldn’t copy the code. You can still show it on screen.");
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <article
                aria-label={`Your offer from ${business?.name ?? "a place"}`}
                className="overflow-hidden rounded-[24px]"
            >
                <div
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
                    style={{ background: accent, color: words }}
                >
                    {business ? (
                        <Link
                            href={placeHref!}
                            className="flex min-w-0 items-center gap-2.5 no-underline"
                            style={{ color: words }}
                        >
                            <span
                                aria-hidden="true"
                                className="flex size-9 flex-none items-center justify-center rounded-full font-heading text-[14px] font-extrabold"
                                style={{ background: words, color: accent }}
                            >
                                {initialsOf(business.name)}
                            </span>
                            <span className="truncate font-heading text-[18px] font-extrabold tracking-[-0.3px]">
                                {business.name}
                            </span>
                        </Link>
                    ) : (
                        <span className="text-[12px] font-semibold uppercase tracking-[1.1px]">Offer</span>
                    )}

                    <span
                        className="flex-none rounded-[8px] px-3 py-[7px] text-[12px] font-semibold uppercase tracking-[1.1px]"
                        style={{ background: words, color: accent }}
                    >
                        {statusLabels[status]}
                    </span>
                </div>

                <div
                    className="flex flex-col gap-1.5 px-[22px] pb-[26px] pt-5"
                    style={{ background: CARD_BODY, color: CARD_INK }}
                >
                    <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[0.96] tracking-[-1.4px]">
                        {offer?.discount ?? offer?.title ?? "Your offer"}
                    </h1>

                    {offer?.title && (
                        <p
                            className="m-0 text-[17px] font-medium leading-[1.3]"
                            style={{ color: CARD_NOTE }}
                        >
                            {offer.title}
                        </p>
                    )}
                </div>

                <Tear size={CARD_TEAR_PAGE} />

                <div
                    className="flex flex-col items-center gap-4 px-[22px] py-7"
                    style={{ background: CARD_BODY }}
                >
                    <span
                        className="text-[12px] font-semibold uppercase tracking-[1.2px]"
                        style={{ color: CARD_QUIET }}
                    >
                        Show it when you pay
                    </span>

                    {isReady && <VoucherQr code={redemption.code} />}

                    <span
                        data-slot="card-code"
                        className="font-mono text-[28px] font-bold tracking-[0.12em]"
                    >
                        {redemption.code}
                    </span>

                    <p className="m-0 text-center text-[14.5px] leading-[1.45]" style={{ color: CARD_QUIET }}>
                        {statusLines[status]}
                    </p>

                    {isReady && (
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <Button type="button" variant="outline" size="sm" onClick={copyCode}>
                                <FiCopy aria-hidden="true" />
                                Copy code
                            </Button>

                            <p role="status" className="text-xs text-brand-muted">
                                {copyMessage}
                            </p>
                        </div>
                    )}
                </div>
            </article>

            <div className="flex flex-col gap-5 text-[15px] leading-[1.5] text-brand-ink">
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <p className="m-0 text-brand-muted">Grabbed</p>
                        <p className="m-0 mt-1 font-semibold">{formatDate(redemption.claimedAt)}</p>
                    </div>

                    {redemption.usedAt ? (
                        <div>
                            <p className="m-0 text-brand-muted">Used</p>
                            <p className="m-0 mt-1 font-semibold">{formatDate(redemption.usedAt)}</p>
                        </div>
                    ) : offer?.expiresAt ? (
                        <div>
                            <p className="m-0 text-brand-muted">Ends</p>
                            <p className="m-0 mt-1 font-semibold">{formatDate(offer.expiresAt)}</p>
                        </div>
                    ) : null}
                </div>

                {/* What the offer covers, in the business's own words. The
                    title is a name for it; this is the thing itself, and
                    it settles what to ask for at the counter. */}
                {offer?.description && (
                    <div className="rounded-[18px] bg-brand-paper p-4">
                        <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-brand-ink/55">
                            What you get
                        </p>
                        <p className="m-0 mt-1.5 whitespace-pre-line leading-6 text-brand-ink/80">
                            {offer.description}
                        </p>
                    </div>
                )}

                {offer?.availability && (
                    <div className="flex items-start gap-2 text-brand-muted">
                        <FiClock aria-hidden="true" className="mt-1 size-4 shrink-0" />
                        <p className="m-0">{offer.availability}</p>
                    </div>
                )}

                {/* The offer says when it runs; this one is held to it,
                    and being turned away at the counter is a worse way
                    to find that out than being told here. */}
                {offer?.window && (
                    <Alert kind="warning">
                        <AlertDescription>
                            <p>
                                Only valid {formatSchedule(offer.window)}. Staff can&apos;t mark it
                                used at any other time.
                            </p>
                        </AlertDescription>
                    </Alert>
                )}

                {business?.address && (
                    <div className="flex items-start gap-2 text-brand-muted">
                        <FiMapPin aria-hidden="true" className="mt-1 size-4 shrink-0" />
                        <p className="m-0">{business.address}</p>
                    </div>
                )}

                {offer?.terms && (
                    <details className="rounded-[18px] border border-brand-ink/15">
                        <summary className="cursor-pointer px-4 py-3 font-semibold">Offer terms</summary>
                        <p className="m-0 whitespace-pre-line px-4 pb-4 leading-7 text-brand-muted">
                            {offer.terms}
                        </p>
                    </details>
                )}

                <div className="flex flex-wrap gap-3">
                    {offer?.slug && offer.approved && (
                        <Button
                            render={<Link href={`/offers/${offer.slug}`} />}
                            nativeButton={false}
                            variant="outline"
                            size="sm"
                        >
                            See the offer
                        </Button>
                    )}

                    {directionsUrl && (
                        <Button
                            render={<a href={directionsUrl} target="_blank" rel="noopener noreferrer" />}
                            nativeButton={false}
                            variant="outline"
                            size="sm"
                        >
                            <FiMapPin aria-hidden="true" />
                            Get directions
                        </Button>
                    )}

                    {!isReady && (
                        <Button
                            render={<Link href="/contact" />}
                            nativeButton={false}
                            variant="quiet"
                            size="sm"
                        >
                            Need help?
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
