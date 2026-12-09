"use client";

import { QrPoster } from "@/components/qr-poster";
import { posterAtWidth } from "@/lib/poster-sizes";

// The real poster render, not a drawing of one: the same component
// that draws the sheet on /poster/<id>, at a width that fits beside
// the fields.

import type { ComponentProps } from "react";

// Everything about the poster that the fields do not change.
export type PreviewBase = Omit<
    ComponentProps<typeof QrPoster>,
    | "width"
    | "height"
    | "fontSize"
    | "layout"
    | "colour"
    | "eyebrow"
    | "headline"
    | "detail"
    | "offer"
    | "card"
    | "eyebrowFallback"
> & { card?: ComponentProps<typeof QrPoster>["card"] };

export function PosterPreview({
    base,
    // What the sheet is pointing at, which decides the words it
    // prints when the fields are left empty. Server-side this cannot
    // be known: the target is chosen here.
    offer,
    card,
    eyebrowFallback,
    headlineFallback,
    layout,
    colour,
    eyebrow,
    headline,
    detail,
}: {
    base: PreviewBase;
    offer: { discount: string; description: string | null } | null;
    card: PreviewBase["card"];
    eyebrowFallback: string;
    // The big line when the business writes none, from the same
    // suggestedWords() the print page uses (M5).
    headlineFallback: string;
    layout: string;
    colour: string;
    eyebrow: string;
    headline: string;
    detail: string;
}) {
    const width = 320;

    return (
        <div className="flex flex-col gap-2.5">
            <span className="text-[14px] font-semibold text-[#A8A39A]">Your poster, live</span>
            <div className="overflow-hidden rounded-xl" style={{ width }}>
                <QrPoster
                    {...base}
                    offer={offer}
                    card={card}
                    eyebrowFallback={eyebrowFallback}
                    headlineFallback={headlineFallback}
                    {...posterAtWidth(width)}
                    layout={layout}
                    colour={colour}
                    eyebrow={eyebrow || undefined}
                    headline={headline || undefined}
                    detail={detail || undefined}
                />
            </div>
        </div>
    );
}
