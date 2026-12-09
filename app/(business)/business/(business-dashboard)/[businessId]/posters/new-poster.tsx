"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CUSTOM_COLOUR } from "@/lib/poster-colour";
import { CARD_COLOURS } from "@/lib/stamp-card-design";
import { createQrCode } from "./actions";
import { MakeItYours, type LayoutChoice } from "./make-it-yours";
import { StepBar } from "./step-bar";
import { suggestedWords } from "./suggested-words";
import { PosterPreview, type PreviewBase } from "./poster-preview";
import { WhatItsFor, type OfferChoice, type TargetOption } from "./what-its-for";
import { Button } from "@/components/ui/button";

// Mockups 100 to 102, as three steps over one form. Nothing is written
// until the last press, and what has been typed survives a refresh:
// the draft is kept per browser, which is where a half-finished poster
// belongs.

const DRAFT = "promotello:new-poster";



export function NewPoster({
    businessId,
    options,
    offers,
    layoutsFor,
    placeColourName,
    placeColour,
    wordsFor,
    preview,
    businessName,
    asked,
    notLiveYet,
    card,
    cardId,
    previewCard,
    offerWords,
}: {
    businessId: string;
    options: TargetOption[];
    offers: OfferChoice[];
    // Only the layouts that can draw the chosen target.
    layoutsFor: Record<string, LayoutChoice[]>;
    placeColourName: string | null;
    // The place's own colour, where it is one of the named ones. The
    // sheet starts on it, because the line under the picker says it
    // does (L3).
    placeColour: string | null;
    // The words a target starts with, so the headline is not empty.
    wordsFor: Record<string, { headline: string; detail: string } | undefined>;
    preview: PreviewBase;
    businessName: string;
    // The page has not been approved yet. Making the poster is most of
    // the work of getting one into a window, and it was the one part a
    // business waiting could not do
    // (20270125090000_a_poster_is_made_before_the_page_is_live.sql).
    // What the link that opened this already decided.
    asked: string | null;
    notLiveYet: boolean;
    card: { stamps_required: number; reward: string } | null;
    cardId: string | null;
    // The card as the stamp layouts draw it, and each offer's own
    // words, so the sheet changes with the choice rather than always
    // showing the first offer.
    previewCard: PreviewBase["card"];
    offerWords: Record<string, { discount: string; description: string | null }>;
}) {
    const base = `/business/${businessId}/posters`;

    // Arriving with the answer means the first step is already
    // answered, so the builder opens on the look.
    const askedOffer = asked && offers.some((one) => one.id === asked) ? asked : null;
    const askedTarget = askedOffer ? "offer" : asked;

    const [step, setStep] = useState<0 | 1>(askedTarget ? 1 : 0);
    const [target, setTarget] = useState(
        askedTarget ?? options.find((one) => !one.blocked)?.value ?? "business",
    );
    const [offerId, setOfferId] = useState(askedOffer ?? offers[0]?.id ?? "");
    const [name, setName] = useState("");
    const [eyebrow, setEyebrow] = useState("");
    const [headline, setHeadline] = useState("");
    const [detail, setDetail] = useState("");
    const [layout, setLayout] = useState("classic");
    const [colour, setColour] = useState(placeColour ?? "lime");
    const [size, setSize] = useState("a4");
    const [header, setHeader] = useState("#C8F53C");
    const [accent, setAccent] = useState("#151412");

    // Restore a draft. Wrapped because a private window, blocked site
    // data or a thumbnail capture can all make this throw.
    //
    // Not when the link said what the poster is for. "Make a poster for
    // this card" arrives as ?for=stamp_card and means it: restoring the
    // last session on top of that opened the editor on the old offer,
    // and the sheet that came out was an offer poster whose code opened
    // the offer page (H4).
    useEffect(() => {
        if (asked) return;

        try {
            const saved = sessionStorage.getItem(DRAFT);
            if (!saved) return;
            const d = JSON.parse(saved);
            if (typeof d !== "object" || !d) return;
            if (typeof d.target === "string") setTarget(d.target);
            if (typeof d.offerId === "string") setOfferId(d.offerId);
            if (typeof d.name === "string") setName(d.name);
            if (typeof d.eyebrow === "string") setEyebrow(d.eyebrow);
            if (typeof d.headline === "string") setHeadline(d.headline);
            if (typeof d.detail === "string") setDetail(d.detail);
            if (typeof d.layout === "string") setLayout(d.layout);
            if (typeof d.colour === "string") setColour(d.colour);
            if (typeof d.size === "string") setSize(d.size);
            if (d.step === 1) setStep(1);
        } catch {
            // No draft to restore, which is not a problem.
        }
    }, []);

    const layouts = layoutsFor[target] ?? layoutsFor.business ?? [];

    // A layout that cannot draw the chosen target is not kept. Worked
    // out while rendering rather than corrected afterwards, so the
    // first paint is already right.
    const chosenLayout =
        layouts.some((one) => one.value === layout) ? layout : layouts[0]?.value ?? "classic";

    useEffect(() => {
        try {
            sessionStorage.setItem(
                DRAFT,
                JSON.stringify({ step, target, offerId, name, eyebrow, headline, detail, layout: chosenLayout, colour, size }),
            );
        } catch {
            // The draft is a convenience, never the record.
        }
    }, [step, target, offerId, name, eyebrow, headline, detail, chosenLayout, colour, size]);


    const words = wordsFor[target === "offer" ? offerId : target];

    const suggested = suggestedWords({
        target,
        businessName,
        offerTitle: target === "offer" ? offerWords[offerId]?.discount ?? null : null,
        card,
    });

    // The eight the database allows, plus the business's own two.
    // Mockup 101 offers four themes -- paper, all-over, dark, your own
    // -- which is a different model from the one the code has.
    const colours: LayoutChoice[] = (Object.entries(CARD_COLOURS) as [string, { label: string }][]).map(
        ([value, one]) => ({ value, label: one.label }),
    );

    // The ninth the database allows: the business's own two hexes.
    colours.push({ value: CUSTOM_COLOUR, label: "Your own colours" });

    return (
        <div className="flex max-w-[1100px] flex-col gap-6 text-brand-paper">
            <Link href={base} className="inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-semibold no-underline">
                ‹ QR posters
            </Link>

            <StepBar at={step} onGo={(to) => setStep(to === 0 ? 0 : 1)} />

            {step === 0 ? (
                <>
                    <div className="flex flex-col gap-1.5">
                        <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                            What&apos;s this poster for?
                        </h1>
                        <p className="m-0 text-[17px] text-[#D9D4C8]">
                            Pick where scanning it should take people. You can change
                            this later without reprinting.
                        </p>
                    </div>

                    {notLiveYet && (
                        <p className="m-0 rounded-[20px] bg-[#24221F] p-5 text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Make it now, put it up when your page is live. We check
                            every new business, usually the same day, and the code
                            starts working the moment yours goes through.
                        </p>
                    )}

                    <WhatItsFor
                        options={options}
                        offers={offers}
                        target={target}
                        offerId={offerId}
                        onTarget={setTarget}
                        onOffer={setOfferId}
                    />

                    <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                        <Button variant="primary" type="button" onClick={() => setStep(1)}>
                            Next: make it yours
                        </Button>
                        <Button variant="onInk" render={<Link href={base} />} nativeButton={false}>
                            Cancel
                        </Button>
                    </div>
                </>
            ) : (
                <>
                    <div className="flex flex-col gap-1.5">
                        <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                            Make it yours
                        </h1>
                        <p className="m-0 text-[17px] text-[#D9D4C8]">
                            Change the words and the look. The preview is the sheet
                            that comes out of the printer.
                        </p>
                    </div>

                    <form
                        action={createQrCode}
                        className="flex flex-col gap-6"
                        // The draft exists so a reload mid-wizard does
                        // not lose the typing. Once it is saved it has
                        // done its job -- and it was never cleared, so
                        // the next /posters/new opened on step 2 with
                        // the last poster's offer and words still in it.
                        onSubmit={() => {
                            try {
                                sessionStorage.removeItem(DRAFT);
                            } catch {
                                // Nothing to clear is not a problem.
                            }
                        }}
                    >
                        <input type="hidden" name="businessId" value={businessId} />
                        <input type="hidden" name="target" value={target === "offer" ? offerId : target} />
                        {/* Which card, when that is what it opens.
                            Without this the poster points at nothing
                            and record_qr_scan sends the scan to the
                            business page instead. */}
                        {target === "stamp_card" && cardId && (
                            <input type="hidden" name="stampCardProgramId" value={cardId} />
                        )}
                        <input type="hidden" name="posterLayout" value={chosenLayout} />
                        <input type="hidden" name="posterColour" value={colour} />
                        {colour === CUSTOM_COLOUR && (
                            <>
                                <input type="hidden" name="posterHeader" value={header} />
                                <input type="hidden" name="posterAccent" value={accent} />
                            </>
                        )}
                        <input type="hidden" name="posterSize" value={size} />
                        <input type="hidden" name="label" value={name} />
                        <input type="hidden" name="posterEyebrow" value={eyebrow} />
                        <input type="hidden" name="posterHeadline" value={headline} />
                        <input type="hidden" name="posterDescription" value={detail} />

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
                            layout={chosenLayout}
                            setLayout={setLayout}
                            layouts={layouts}
                            colour={colour}
                            setColour={setColour}
                            colours={colours}
                            size={size}
                            setSize={setSize}
                            placeColourName={placeColourName}
                            placeColour={placeColour}
                            bioHref={`/business/${businessId}/page`}
                            wordsHint={words ? `Starts as ${words.headline}.` : null}
                            suggested={suggested}
                            header={header}
                    setHeader={setHeader}
                    accent={accent}
                    setAccent={setAccent}
                    detailPlaceholder={
                                target === "offer" ? offerWords[offerId]?.description ?? null : null
                            }
                        />
                        </div>

                        <PosterPreview
                            base={preview}
                            offer={
                                // Only a real offer. A stamp card used
                                // to be passed as one so its headline
                                // reached the sheet, which is why the
                                // preview and the print disagreed --
                                // the print page had no such fake and
                                // fell through to "See what's on at
                                // <place>". Both now hand the poster
                                // the same headlineFallback (M5).
                                target === "offer" ? offerWords[offerId] ?? null : null
                            }
                            card={target === "stamp_card" ? previewCard : null}
                            eyebrowFallback={suggested.eyebrow}
                            headlineFallback={suggested.headline}
                            layout={chosenLayout}
                            colour={colour}
                            eyebrow={eyebrow}
                            headline={headline}
                            detail={detail}
                        />
                        </div>

                        <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                            <Button variant="primary" type="submit" disabled={name.trim().length < 2}>
                                Save and print
                            </Button>
                            <Button variant="onInk" type="button" onClick={() => setStep(0)}>
                                Back
                            </Button>
                        </div>
                    </form>
                </>
            )}
        </div>
    );
}
