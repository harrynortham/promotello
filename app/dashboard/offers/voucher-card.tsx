"use client";

import { businessPath } from "@/lib/slugs";
import Link from "next/link";
import { useState } from "react";
import {
    FiClock,
    FiCopy,
    FiMapPin,
} from "react-icons/fi";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VoucherQr } from "@/components/voucher-qr";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatSchedule } from "@/lib/schedule";

import type { VoucherStatus, WalletRedemption } from "./voucher-status";
import { Alert, AlertDescription } from "@/components/ui/alert";

const statusLabels: Record<VoucherStatus, string> = {
    ready: "Ready to use",
    used: "Used",
    expired: "Expired",
    unavailable: "Check availability",
};

const statusClasses: Record<VoucherStatus, string> = {
    ready: "border-emerald-200 bg-emerald-50 text-emerald-800",
    used: "border-border bg-muted text-muted-foreground",
    expired: "border-amber-200 bg-amber-50 text-amber-900",
    unavailable: "border-border bg-muted text-muted-foreground",
};

function formatDate(value: string | null) {
    if (!value) {
        return "Date unavailable";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
}

// One voucher on its own page: the QR code and code to show at the till,
// with the offer's details.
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

    const directionsUrl = business?.address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            business.address,
        )}`
        : null;

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(redemption.code);
            setCopyMessage("Code copied.");
        } catch {
            setCopyMessage(
                "Couldn’t copy the code. You can still show it on screen.",
            );
        }
    }

    return (
        <Card className="overflow-hidden rounded-xl shadow-none">
            <CardHeader>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        {business ? (
                            <Link
                                href={businessPath(business)}
                                className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
                            >
                                {business.name}
                            </Link>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Business details unavailable
                            </p>
                        )}

                        <CardTitle className="mt-2 text-2xl leading-tight">
                            {offer?.title ?? "Offer details unavailable"}
                        </CardTitle>

                        {/* text-brand-accent-text, not text-primary:
                            primary is lime, and globals.css says why
                            that cannot be text here -- "Lime is a fill
                            and a highlight, never text on a light
                            background, so on paper this is ink". This
                            card is paper (L10). */}
                        {offer?.discount && (
                            <p className="mt-3 font-semibold text-brand-accent-text">
                                {offer.discount}
                            </p>
                        )}
                    </div>

                    <Badge
                        variant="outline"
                        className={`w-fit shrink-0 ${statusClasses[status]}`}
                    >
                        {statusLabels[status]}
                    </Badge>
                </div>
            </CardHeader>

            <CardContent>
                <div
                    className={`rounded-xl border border-dashed p-5 text-center sm:p-7 ${isReady
                            ? "border-brand-ink/20 bg-brand-ink text-white"
                            : "border-border bg-muted/40"
                        }`}
                >
                    <p
                        className={`text-xs font-medium uppercase tracking-widest ${isReady
                                ? "text-white/65"
                                : "text-muted-foreground"
                            }`}
                    >
                        Your redemption code
                    </p>

                    {isReady && (
                        <VoucherQr code={redemption.code} className="mx-auto mt-4 size-60" />
                    )}

                    <p className="mt-3 break-all font-mono text-3xl font-semibold tracking-widest sm:text-4xl">
                        {redemption.code}
                    </p>

                    <p
                        className={`mt-4 text-sm leading-6 ${isReady
                                ? "text-white/70"
                                : "text-muted-foreground"
                            }`}
                    >
                        {status === "ready" &&
                            "Show this to staff when you pay. They can scan it or type the code."}

                        {status === "used" &&
                            "The business has marked this voucher as used."}

                        {status === "expired" &&
                            "The offer’s published expiry date has passed."}

                        {status === "unavailable" &&
                            "We can’t confirm current availability. Contact the business or support before visiting."}
                    </p>
                </div>

                {isReady && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={copyCode}
                        >
                            <FiCopy aria-hidden="true" />
                            Copy code
                        </Button>

                        <p
                            role="status"
                            className="text-xs text-muted-foreground"
                        >
                            {copyMessage}
                        </p>
                    </div>
                )}

                <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                    <div>
                        <p className="text-muted-foreground">
                            Claimed
                        </p>

                        <p className="mt-1 font-medium">
                            {formatDate(redemption.claimedAt)}
                        </p>
                    </div>

                    {redemption.usedAt ? (
                        <div>
                            <p className="text-muted-foreground">
                                Used
                            </p>

                            <p className="mt-1 font-medium">
                                {formatDate(redemption.usedAt)}
                            </p>
                        </div>
                    ) : offer?.expiresAt ? (
                        <div>
                            <p className="text-muted-foreground">
                                Offer expires
                            </p>

                            <p className="mt-1 font-medium">
                                {formatDate(offer.expiresAt)}
                            </p>
                        </div>
                    ) : null}
                </div>

                {/* What the offer covers, in the business's own words. The
                    title is a name for it; this is the thing itself, and
                    it settles what to ask for at the counter. */}
                {offer?.description && (
                    <div className="mt-5 rounded-xl bg-brand-paper p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-ink/55">
                            What you get
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-brand-ink/80">
                            {offer.description}
                        </p>
                    </div>
                )}

                {offer?.availability && (
                    <div className="mt-5 flex items-start gap-2 text-sm leading-7 text-muted-foreground">
                        <FiClock
                            aria-hidden="true"
                            className="mt-1.5 size-4 shrink-0"
                        />

                        <p>{offer.availability}</p>
                    </div>
                )}

                {/* The offer says when it runs; this one is held to it,
                    and being turned away at the counter is a worse way
                    to find that out than being told here. */}
                {offer?.window && (
                    <Alert kind="warning" className="mt-3"><AlertDescription>
<p>
                            Only valid {formatSchedule(offer.window)}. Staff can&apos;t
                            mark it used at any other time.
                        </p>
                    </AlertDescription></Alert>
                )}

                {business?.address && (
                    <div className="mt-3 flex items-start gap-2 text-sm leading-7 text-muted-foreground">
                        <FiMapPin
                            aria-hidden="true"
                            className="mt-1.5 size-4 shrink-0"
                        />

                        <p>{business.address}</p>
                    </div>
                )}

                {offer?.terms && (
                    <details className="mt-5 rounded-xl border">
                        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
                            Offer terms
                        </summary>

                        <p className="whitespace-pre-line px-4 pb-4 text-sm leading-7 text-muted-foreground">
                            {offer.terms}
                        </p>
                    </details>
                )}

                <Separator className="my-6" />

                <div className="flex flex-wrap gap-3">
                    {offer?.slug && offer.approved && (
                        <Button
                            render={
                                <Link href={`/offers/${offer.slug}`} />
                            }
                            nativeButton={false}
                            variant="outline"
                            size="sm"
                        >
                            View offer page
                        </Button>
                    )}

                    {directionsUrl && (
                        <Button
                            render={
                                <a
                                    href={directionsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                />
                            }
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
            </CardContent>
        </Card>
    );
}
