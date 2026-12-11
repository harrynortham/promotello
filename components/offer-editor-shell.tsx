"use client";

import Link from "next/link";

import { OfferPreview, type PreviewValues } from "@/components/offer-preview";
import { Button } from "@/components/ui/button";
import { FREE_LIVE_OFFER_LIMIT } from "@/lib/billing";

// The editor's frame, shared by creating and editing
// (docs/restyle/mockups/57 desktop, 55 phone), so the two cannot
// drift into different screens for the same job.
//
// The sections are the mockup's: the offer, when it works, limits.
// The preview sits beside them on a desktop and under them on a
// phone, which is the only difference between the two mockups.

export function OfferSection({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-[22px] bg-white p-6 sm:p-7">
            <h2 className="font-heading text-xl font-extrabold tracking-tight">{title}</h2>
            <div className="mt-5 space-y-5">{children}</div>
        </section>
    );
}

export function OfferEditorShell({
    title,
    intro,
    backHref,
    preview,
    businessName,
    accent,
    onSaveDraft,
    saveLabel,
    publishLabel,
    busy,
    canPublish,
    children,
}: {
    title: string;
    intro: string;
    // Back to the offers list, as the mockup's header has it.
    backHref?: string;
    preview: PreviewValues;
    // Whose offer it is, for the preview's card.
    businessName?: string | null;
    accent?: string | null;
    // Absent when there is nothing to draft, such as an offer that is
    // already live.
    onSaveDraft?: () => void;
    saveLabel?: string;
    publishLabel: string;
    busy?: boolean;
    // False on Free with an offer already live: the button cannot do
    // what it says, so it says what it can.
    canPublish: boolean;
    children: React.ReactNode;
}) {
    return (
        <div className="text-brand-paper">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1.5">
                    {backHref && (
                        <Link
                            href={backHref}
                            className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-[#A8A39A] no-underline hover:text-brand-paper"
                        >
                            <svg
                                aria-hidden="true"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M15 5l-7 7 7 7" />
                            </svg>
                            Offers
                        </Link>
                    )}

                    <h1 className="font-heading text-5xl font-extrabold leading-[0.96] tracking-[-1.5px]">
                        {title}
                    </h1>
                    <p className="mt-2 text-lg text-[#A8A39A]">{intro}</p>
                </div>

            </header>

            {/* A container, so what is inside can ask whether the
                preview ended up beside the form or under it. These two
                columns wrap when the row has less than 768px for them
                (420 + 320 + the 28px gap), which is not a breakpoint:
                the dashboard's own sidebar opens at lg and takes the
                row back under it, so a 1040px laptop wraps where a
                1000px one does not. The photo field's "further down"
                reads this. */}
            <div className="@container mt-7 flex flex-wrap items-start gap-7">
                <div className="flex min-w-0 flex-[3_1_420px] flex-col gap-4">
                    {children}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {onSaveDraft && (
                            <Button size="sm"
                                type="button"
                                variant="onInk"
                                disabled={busy}
                                onClick={onSaveDraft}
                            >
                                {saveLabel ?? "Save for later"}
                            </Button>
                        )}

                        <Button size="sm" variant="primary"
                            type="submit"
                            disabled={busy || !canPublish}
                        >
                            {busy ? "Saving…" : publishLabel}
                        </Button>
                    </div>
                </div>

                <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-4 lg:sticky lg:top-5">
                    <OfferPreview values={preview} businessName={businessName} accent={accent} />

                    {!canPublish && (
                        <div className="rounded-[22px] bg-[#E8E2D3] p-5 text-brand-ink">
                            <p className="font-heading font-extrabold">
                                {FREE_LIVE_OFFER_LIMIT === 1
                                    ? "One live offer on Free."
                                    : `${FREE_LIVE_OFFER_LIMIT} live offers on Free.`}
                            </p>

                            <p className="mt-2 text-sm leading-6 text-brand-ink/70">
                                You already have{" "}
                                {FREE_LIVE_OFFER_LIMIT === 1 ? "one" : "them"} running. Save this
                                for later, or go Pro and run as many as you like.
                            </p>

                            <Button variant="ink" size="sm" className="mt-4" render={<Link href="/pricing" />} nativeButton={false}>
                                See Pro
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
