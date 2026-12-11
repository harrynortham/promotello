"use client";

import { OfferCard } from "@/components/cards/offer-card";
import { initialsOf } from "@/lib/shop-initials";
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
    // The offer's photo, if it has one: the one just chosen (an object
    // URL, since nothing is uploaded until Save) or the one already
    // stored. The offer's own page draws it above the band, so the
    // preview does too -- a card with no photograph was not what the
    // customer would open.
    photo?: string | null;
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

export function OfferPreview({
    values,
    businessName,
    accent,
}: {
    values: PreviewValues;
    // Whose offer it is, and the colour they picked: the card is
    // drawn in them, the way the customer will see it.
    businessName?: string | null;
    accent?: string | null;
}) {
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

            {/* The card itself, not a picture of one: the preview
                is only worth having if it is the thing the customer
                will open (mockup 214, and 212 draws it on a place's
                page). The band says what it is, because the page it
                sits on already says whose. */}
            <OfferCard
                use="place"
                colour={accent}
                place={{ name: businessName ?? "Your place", initials: initialsOf(businessName ?? "Your place") }}
                status={ends ? `Ends ${ends}` : "On now"}
                photo={values.photo ?? null}
                headline={headline || "Your offer"}
                // The line a customer reads under the offer is when
                // they can use it, which is what a place's page draws
                // (212). It is the thing that stops somebody turning
                // up on a Sunday, so the preview has to show it.
                line={when}
                behind="#151412"
                action={
                    <span className="flex min-h-[50px] items-center justify-center rounded-full bg-brand-ink px-5 font-heading text-[16px] font-extrabold text-brand-paper">
                        Grab it
                    </span>
                }
            />

            {values.terms?.trim() && (
                <span className="text-xs leading-5 text-[#A8A39A]">{values.terms.trim()}</span>
            )}

            {sentence && (
                <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                    <strong className="font-semibold text-brand-paper">In a sentence:</strong>{" "}
                    {sentence}
                </p>
            )}
        </aside>
    );
}
