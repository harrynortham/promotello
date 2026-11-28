"use client";

import { Ticket } from "@/components/brand-shapes";
import { offerInOneSentence } from "@/lib/offer-sentence";
import { offerHeadline, type OfferKind } from "@/lib/offer-kinds";
import { availabilityLine, type OfferAudience } from "@/lib/schedule";

// How customers will see it, beside the form
// (docs/restyle/mockups/57-dashboard-offer-editor-desktop.html).
//
// The ticket and the sentence are built from the same two functions
// the public page uses, so the preview cannot show one thing and the
// page word it differently.

export type PreviewValues = {
    kind: OfferKind;
    kindValue?: number | string | null;
    kindQuantity?: number | string | null;
    kindItem?: string | null;
    condition?: string | null;
    discount?: string | null;
    days?: number[] | null;
    from?: string | null;
    until?: string | null;
    audience?: OfferAudience | null;
    terms?: string | null;
    description?: string | null;
    expiresAt?: string | null;
};

// "Ends Friday" only means something if the next Friday is the one
// meant. Past a week it has to be a date, or a March offer reads as
// though it finishes this week.
const endsOn = (value: string | null | undefined) => {
    if (!value) return null;

    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);

    if (days >= 0 && days < 7) {
        return date.toLocaleDateString("en-GB", { weekday: "long" });
    }

    // No year: an offer that runs long enough to need one is rare,
    // and the ticket is read today.
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
};

export function OfferPreview({ values }: { values: PreviewValues }) {
    const headline = offerHeadline({
        kind: values.kind,
        value: values.kindValue,
        quantity: values.kindQuantity,
        item: values.kindItem,
        condition: values.condition,
        text: values.discount,
    });

    const when = availabilityLine({
        days: values.days ?? null,
        from: values.from ?? null,
        until: values.until ?? null,
        audience: values.audience ?? "everyone",
    });

    const sentence = offerInOneSentence({
        headline: {
            kind: values.kind,
            value: values.kindValue,
            quantity: values.kindQuantity,
            item: values.kindItem,
            condition: values.condition,
            text: values.discount,
        },
        availability: {
            days: values.days ?? null,
            from: values.from ?? null,
            until: values.until ?? null,
            audience: values.audience ?? "everyone",
        },
        terms: values.terms,
        expiresAt: values.expiresAt,
    });

    const ends = endsOn(values.expiresAt);

    return (
        <aside
            aria-label="How customers will see it"
            className="flex min-w-0 flex-[2_1_320px] flex-col gap-4"
        >
            <span className="text-[13px] font-semibold uppercase tracking-[1.5px] text-[#A8A39A]">
                How customers will see it
            </span>

            {/* The shop card, exactly as the mockup draws it: an
                awning over the name, and the offer on a ticket under
                it. Not a link -- it is the card, not a route. */}
            <div className="flex flex-col gap-3 rounded-[28px] bg-brand-paper p-4 text-brand-ink">
                {/* The notches either side, as the mockup cuts them. */}
                <Ticket notch={11} className="rounded-[18px] bg-brand-ink text-brand-paper">
                    <div className="flex flex-col gap-3 px-6 py-5">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                            <span className="-rotate-3 rounded-[5px] border-2 border-brand-accent px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-accent">
                                {when}
                            </span>

                            {ends && (
                                <span className="text-[11px] uppercase tracking-[1px] text-[#A8A39A]">
                                    Ends {ends}
                                </span>
                            )}
                        </span>

                        <span className="font-heading text-[28px] font-extrabold leading-none tracking-[-0.6px]">
                            {headline || "Your offer"}
                        </span>

                        {values.description?.trim() && (
                            <span className="text-sm leading-6 text-[#D9D4C8]">
                                {values.description.trim()}
                            </span>
                        )}

                        <span className="self-stretch rounded-full bg-brand-accent p-3 text-center font-heading text-[17px] font-extrabold text-brand-ink">
                            Grab it
                        </span>

                        {/* The small print, under the offer and in
                            smaller type, the way it reads on a card. */}
                        {values.terms?.trim() && (
                            <span className="text-xs leading-5 text-[#A8A39A]">
                                {values.terms.trim()}
                            </span>
                        )}
                    </div>
                </Ticket>
            </div>

            {sentence && (
                <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                    <strong className="font-semibold text-brand-paper">In a sentence:</strong>{" "}
                    {sentence}
                </p>
            )}
        </aside>
    );
}
