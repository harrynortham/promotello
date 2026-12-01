"use client";

import { useState } from "react";
import Link from "next/link";
import { CUSTOM_COLOUR } from "@/lib/poster-colour";
import { CARD_COLOURS, startsAsPlaceColour } from "@/lib/stamp-card-design";
import { savePosterLook } from "./actions";
import { MakeItYours, type LayoutChoice } from "./make-it-yours";
import { PosterPreview, type PreviewBase } from "./poster-preview";

// Mockup 101 for a poster already on a wall. The only thing that is
// different is what it says at the bottom: the code does not change,
// so nothing has to be reprinted.

export function ChangeTheLook({
    businessId,
    codeId,
    layouts,
    bioAccent,
    preview,
    suggested,
    previewOffer,
    previewCard,
    poster,
}: {
    businessId: string;
    codeId: string;
    layouts: LayoutChoice[];
    bioAccent: string | null;
    preview: PreviewBase;
    suggested: { eyebrow: string; headline: string } | null;
    previewOffer: { discount: string; description: string | null } | null;
    previewCard: PreviewBase["card"];
    poster: {
        label: string;
        eyebrow: string;
        headline: string;
        detail: string;
        layout: string;
        colour: string;
        size: string;
        header: string | null;
        accent: string | null;
    };
}) {
    const base = `/business/${businessId}/posters`;

    const [name, setName] = useState(poster.label);
    const [eyebrow, setEyebrow] = useState(poster.eyebrow);
    const [headline, setHeadline] = useState(poster.headline);
    const [detail, setDetail] = useState(poster.detail);
    const [layout, setLayout] = useState(poster.layout);
    const [colour, setColour] = useState(poster.colour);
    const [size, setSize] = useState(poster.size);
    const [header, setHeader] = useState(poster.header ?? "#C8F53C");
    const [accent, setAccent] = useState(poster.accent ?? "#151412");

    const placeColour = startsAsPlaceColour(bioAccent);

    const colours: LayoutChoice[] = (
        Object.entries(CARD_COLOURS) as [string, { label: string }][]
    ).map(([value, one]) => ({ value, label: one.label }));

    colours.push({ value: CUSTOM_COLOUR, label: "Your own colours" });

    return (
        <div className="flex max-w-[1100px] flex-col gap-6 text-brand-paper">
            <Link
                href={base}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-semibold no-underline"
            >
                ‹ QR posters
            </Link>

            <div className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                    Change the look
                </h1>
                <p className="m-0 text-[17px] text-[#D9D4C8]">
                    Change the words and the look. The preview is the sheet that comes
                    out of the printer.
                </p>
            </div>

            <form action={savePosterLook} className="flex flex-col gap-6">
                <input type="hidden" name="businessId" value={businessId} />
                <input type="hidden" name="codeId" value={codeId} />
                <input type="hidden" name="label" value={name} />
                <input type="hidden" name="posterEyebrow" value={eyebrow} />
                <input type="hidden" name="posterHeadline" value={headline} />
                <input type="hidden" name="posterDescription" value={detail} />
                <input type="hidden" name="posterLayout" value={layout} />
                <input type="hidden" name="posterColour" value={colour} />
                        {colour === CUSTOM_COLOUR && (
                            <>
                                <input type="hidden" name="posterHeader" value={header} />
                                <input type="hidden" name="posterAccent" value={accent} />
                            </>
                        )}
                <input type="hidden" name="posterSize" value={size} />

                <div className="flex flex-wrap items-start gap-8">
                <div className="min-w-0 flex-[1_1_420px]">
                <MakeItYours
                    name={name}
                    setName={setName}
                    eyebrow={eyebrow}
                    setEyebrow={setEyebrow}
                    headline={headline}
                    setHeadline={setHeadline}
                    detail={detail}
                    setDetail={setDetail}
                    layout={layout}
                    setLayout={setLayout}
                    layouts={layouts}
                    colour={colour}
                    setColour={setColour}
                    colours={colours}
                    size={size}
                    setSize={setSize}
                    placeColourName={placeColour ? CARD_COLOURS[placeColour].label : null}
                    bioHref={`/business/${businessId}/page`}
                    wordsHint={null}
                    suggested={suggested}
                    header={header}
                    setHeader={setHeader}
                    accent={accent}
                    setAccent={setAccent}
                    detailPlaceholder={previewOffer?.description ?? null}
                />
                </div>

                <PosterPreview
                    base={preview}
                    offer={previewOffer}
                    card={previewCard}
                    eyebrowFallback={suggested?.eyebrow ?? ""}
                    layout={layout}
                    colour={colour}
                    eyebrow={eyebrow}
                    headline={headline}
                    detail={detail}
                />
                </div>

                {/* The one thing this screen has to say that making a
                    poster does not. */}
                <p className="m-0 rounded-[20px] bg-[#24221F] p-5 text-[15px] leading-[1.5] text-[#D9D4C8]">
                    The code and the link never change, so the sheet on the wall still
                    works. Print it again only if you want the new look on paper.
                </p>

                <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                    <button
                        type="submit"
                        disabled={name.trim().length < 2}
                        className="min-h-[52px] rounded-full bg-brand-accent px-[26px] font-heading text-base font-extrabold text-[#151412] disabled:opacity-50"
                    >
                        Save the look
                    </button>
                    <Link
                        href={base}
                        className="inline-flex min-h-[52px] items-center rounded-full border-2 border-[#4A463F] px-[26px] text-[15px] font-semibold no-underline"
                    >
                        Cancel
                    </Link>
                </div>
            </form>
        </div>
    );
}
