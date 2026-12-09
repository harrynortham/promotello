"use client";

import Link from "next/link";
import { CUSTOM_COLOUR } from "@/lib/poster-colour";
import { POSTER_SIZES } from "@/lib/poster-sizes";

// Mockup 101. The words and the look. The preview beside it is the
// real poster render, at the size it prints.

// The database's limits, which the fields count down to.
export const EYEBROW_MAX = 40;
export const HEADLINE_MAX = 90;
export const DETAIL_MAX = 140;

const PILL = "min-h-[46px] rounded-full border-2 px-[18px] text-[15px] font-semibold";
const ON = "border-brand-paper bg-brand-paper text-[#151412]";
const OFF = "border-[#4A463F] bg-transparent text-brand-paper";

const FIELD =
    "min-h-[46px] rounded-2xl border-2 border-[#4A463F] bg-transparent px-3.5 text-[15px] text-brand-paper placeholder:text-[#6B665E]";

export type LayoutChoice = { value: string; label: string };

function Counted({
    id,
    label,
    hint,
    value,
    max,
    onChange,
    placeholder,
    className = "",
}: {
    id: string;
    label: string;
    hint?: string;
    value: string;
    max: number;
    onChange: (next: string) => void;
    placeholder?: string;
    className?: string;
}) {
    return (
        <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
            <div className="flex justify-between gap-2">
                <label htmlFor={id} className="text-[14px] font-semibold">
                    {label}
                </label>
                <span className="text-[14px] font-semibold text-[#A8A39A]">
                    {value.length} of {max}
                </span>
            </div>
            <input
                id={id}
                value={value}
                maxLength={max}
                placeholder={placeholder}
                onChange={(event) => onChange(event.target.value)}
                className={FIELD}
            />
            {hint && <span className="text-[14px] text-[#A8A39A]">{hint}</span>}
        </div>
    );
}

export function MakeItYours({
    name,
    setName,
    eyebrow,
    setEyebrow,
    headline,
    setHeadline,
    detail,
    setDetail,
    layout,
    setLayout,
    layouts,
    colour,
    setColour,
    colours,
    size,
    setSize,
    placeColourName,
    placeColour,
    bioHref,
    wordsHint,
    suggested,
    detailPlaceholder,
    header,
    setHeader,
    accent,
    setAccent,
}: {
    name: string;
    setName: (v: string) => void;
    eyebrow: string;
    setEyebrow: (v: string) => void;
    headline: string;
    setHeadline: (v: string) => void;
    detail: string;
    setDetail: (v: string) => void;
    layout: string;
    setLayout: (v: string) => void;
    layouts: LayoutChoice[];
    colour: string;
    setColour: (v: string) => void;
    colours: LayoutChoice[];
    size: string;
    setSize: (v: string) => void;
    // The colour the page already uses, named, so "your colour" means
    // something on screen.
    placeColourName: string | null;
    // Which named colour the place's own is, so the line is only shown
    // when that is the one chosen.
    placeColour: string | null;
    bioHref: string;
    // Where the headline comes from when the business leaves it alone.
    wordsHint: string | null;
    // What the sheet prints when a field is left empty.
    suggested: { eyebrow: string; headline: string } | null;
    // An offer's own words, which the sheet prints when this is
    // left empty.
    detailPlaceholder: string | null;
    header: string;
    setHeader: (v: string) => void;
    accent: string;
    setAccent: (v: string) => void;
}) {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1.5">
                <label htmlFor="n-name" className="text-[14px] font-semibold">
                    Where will it go?
                </label>
                <input
                    id="n-name"
                    value={name}
                    maxLength={60}
                    placeholder="By the door"
                    onChange={(event) => setName(event.target.value)}
                    className={FIELD}
                />
                <span className="text-[14px] text-[#A8A39A]">
                    Only you see this. It&apos;s how you tell your posters apart.
                </span>
            </div>

            <section className="flex flex-col gap-3">
                <h2 className="m-0 font-heading text-[20px] font-extrabold">The words</h2>

                <div className="flex flex-wrap gap-4">
                    <Counted
                        className="flex-[1_1_200px]"
                        id="n-eyebrow"
                        label="Small line on top"
                        placeholder={suggested?.eyebrow}
                        value={eyebrow}
                        max={EYEBROW_MAX}
                        onChange={setEyebrow}
                    />
                    <Counted
                        className="flex-[1_1_200px]"
                        id="n-headline"
                        label="Headline"
                        placeholder={suggested?.headline}
                        hint={wordsHint ?? undefined}
                        value={headline}
                        max={HEADLINE_MAX}
                        onChange={setHeadline}
                    />
                </div>

                <Counted
                    id="n-detail"
                    label="Line underneath"
                    placeholder={detailPlaceholder ?? undefined}
                    value={detail}
                    max={DETAIL_MAX}
                    onChange={setDetail}
                />
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="m-0 font-heading text-[20px] font-extrabold">The look</h2>

                <div className="flex flex-col gap-2">
                    <span className="text-[14px] font-semibold">Layout</span>
                    <div className="flex flex-wrap gap-2">
                        {layouts.map((one) => (
                            <button
                                key={one.value}
                                type="button"
                                onClick={() => setLayout(one.value)}
                                className={`${PILL} ${layout === one.value ? ON : OFF}`}
                            >
                                {one.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-[14px] font-semibold">Colours</span>
                    <div className="flex flex-wrap gap-2">
                        {colours.map((one) => (
                            <button
                                key={one.value}
                                type="button"
                                onClick={() => setColour(one.value)}
                                className={`${PILL} ${colour === one.value ? ON : OFF}`}
                            >
                                {one.label}
                            </button>
                        ))}
                    </div>
                    {/* The ninth choice the database allows: the
                        business's own two hexes, which mockup 101 calls
                        "Your own two colours". */}
                    {colour === CUSTOM_COLOUR && (
                        <div className="mt-1 flex flex-wrap gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="n-header" className="text-[14px] font-semibold">
                                    Band colour, as a hex code
                                </label>
                                <input
                                    id="n-header"
                                    name="posterHeader"
                                    value={header}
                                    onChange={(event) => setHeader(event.target.value)}
                                    placeholder="#C8F53C"
                                    className={FIELD}
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="n-accent" className="text-[14px] font-semibold">
                                    Pill colour, as a hex code
                                </label>
                                <input
                                    id="n-accent"
                                    name="posterAccent"
                                    value={accent}
                                    onChange={(event) => setAccent(event.target.value)}
                                    placeholder="#151412"
                                    className={FIELD}
                                />
                            </div>
                        </div>
                    )}

                    {/* Only while it is the place's colour that is
                        chosen. It used to show for any named colour, so
                        picking Lime over a Coral place still read
                        "Using your place colour, Coral" (L3). */}
                    {placeColourName && placeColour && colour === placeColour && (
                        <span className="text-[14px] text-[#A8A39A]">
                            Using your place colour, {placeColourName}.{" "}
                            <Link href={bioHref} className="underline underline-offset-4">
                                Change it
                            </Link>{" "}
                            (changes your page and stamp card too)
                        </span>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-[14px] font-semibold">Size</span>
                    <div className="flex flex-wrap gap-2">
                        {POSTER_SIZES.map((one) => (
                            <button
                                key={one.value}
                                type="button"
                                onClick={() => setSize(one.value)}
                                className={`${PILL} ${size === one.value ? ON : OFF}`}
                            >
                                {one.label}
                            </button>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
}
