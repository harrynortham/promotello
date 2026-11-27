"use client";

import { useState } from "react";

// docs/restyle/mockups/25-demo.html: the two sides of the same day,
// one toggle between them. The customer's phone on one side, what the
// owner sees on the other.
//
// Nothing here reads the database. It is a drawing of a shop that
// does not exist, which is what the mockup asks for and what makes it
// safe to put in an outreach email.

type Side = "customer" | "owner";

function Explainers({ title, items }: { title: string; items: [string, string][] }) {
    return (
        <div className="flex min-w-0 flex-[3_1_340px] flex-col gap-[18px]">
            <h2 className="font-heading text-[clamp(30px,4.4vw,46px)] font-extrabold leading-none tracking-[-1.2px]">
                {title}
            </h2>

            <dl className="flex flex-col gap-4">
                {items.map(([heading, body]) => (
                    <div key={heading} className="border-t-2 border-[#3A3731] pt-3.5">
                        <dt className="font-heading text-xl font-extrabold tracking-tight">
                            {heading}
                        </dt>
                        <dd className="mt-1 leading-7 text-[#D9D4C8]">{body}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

export function DemoSides() {
    const [side, setSide] = useState<Side>("customer");

    return (
        <>
            <div
                role="group"
                aria-label="Which side to show"
                className="inline-flex gap-1 rounded-full bg-[#24221F] p-1"
            >
                {(
                    [
                        ["customer", "What customers see"],
                        ["owner", "What you see"],
                    ] as const
                ).map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={side === value}
                        onClick={() => setSide(value)}
                        className={`flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition-colors ${
                            side === value
                                ? "bg-brand-paper text-brand-ink"
                                : "text-brand-paper/70 hover:text-brand-paper"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {side === "customer" ? (
                <div className="mt-9 flex flex-wrap items-center gap-x-12 gap-y-10">
                    <div className="flex min-w-0 flex-[2_1_280px] justify-center">
                        <div className="w-full max-w-[320px] rounded-[36px] bg-brand-ink p-3 shadow-2xl ring-1 ring-brand-paper/15">
                            <div className="flex flex-col gap-3 rounded-[26px] bg-brand-paper p-4 text-brand-ink">
                                <p className="font-heading text-lg font-extrabold">Odd Sock Coffee</p>

                                <div className="rounded-2xl bg-brand-ink p-4 text-brand-paper">
                                    <p className="font-heading text-base font-extrabold leading-snug">
                                        Free flat white with any breakfast
                                    </p>

                                    <p className="mt-1.5 text-xs text-brand-paper/60">
                                        Weekdays before 11am
                                    </p>

                                    <span className="mt-3 inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 font-heading text-xs font-extrabold text-brand-on-accent">
                                        Grab it
                                    </span>
                                </div>

                                <div className="rounded-[14px] bg-[#E8E2D3] px-3.5 py-3">
                                    <p className="font-heading text-[15px] font-extrabold">
                                        Stamp card: 3 more for a free coffee
                                    </p>

                                    <div
                                        aria-hidden="true"
                                        className="mt-2 grid grid-cols-8 gap-[5px]"
                                    >
                                        {Array.from({ length: 8 }, (_, index) => (
                                            <span
                                                key={index}
                                                className={`aspect-square rounded-full ${
                                                    index < 5
                                                        ? "bg-brand-ink"
                                                        : "border-2 border-dashed border-[#6B665D]"
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                {["Menu", "Directions", "Instagram"].map((label) => (
                                    <span
                                        key={label}
                                        className="rounded-[10px] border-2 border-brand-ink px-3 py-2.5 text-sm font-semibold"
                                    >
                                        {label}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    <Explainers
                        title="Their side: your page on their phone."
                        items={[
                            [
                                "The offer comes first",
                                "It's the reason they tapped your link, so it's the first thing on the page.",
                            ],
                            [
                                "One tap to grab it",
                                "It saves to their phone. They show it at the counter and your staff scan it.",
                            ],
                            [
                                "A stamp card for next time",
                                "Every visit counts towards a reward you choose.",
                            ],
                            [
                                "Then everything else",
                                "Your menu, directions and socials, in the order you put them.",
                            ],
                        ]}
                    />
                </div>
            ) : (
                <div className="mt-9 flex flex-wrap items-center gap-x-12 gap-y-10">
                    <div className="min-w-0 flex-[2_1_320px] rounded-[28px] bg-brand-paper p-7 text-brand-ink sm:p-9">
                        <p className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-ink/55">
                            Odd Sock Coffee · Today
                        </p>

                        <p className="mt-3 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            12 people grabbed your offer.
                        </p>

                        <dl className="mt-8 grid gap-4 sm:grid-cols-3">
                            {[
                                [8, "walked in"],
                                [3, "new faces"],
                                [2, "came back"],
                            ].map(([value, label]) => (
                                <div key={label as string} className="rounded-[18px] bg-[#E8E2D3] px-5 py-4">
                                    <dt className="sr-only">{label}</dt>
                                    <dd>
                                        <span className="block font-heading text-4xl font-extrabold tracking-tight">
                                            {value}
                                        </span>
                                        <span className="mt-1 block text-sm text-brand-ink/65">
                                            {label}
                                        </span>
                                    </dd>
                                </div>
                            ))}
                        </dl>

                        <div className="mt-8 rounded-[18px] border-2 border-brand-ink/10 p-5">
                            <p className="text-xs font-semibold uppercase tracking-[1.4px] text-brand-ink/55">
                                Live now · ends Sunday
                            </p>
                            <p className="mt-2 font-heading text-xl font-extrabold tracking-tight">
                                Free flat white with any breakfast
                            </p>
                        </div>

                        <ul className="mt-6 flex flex-col gap-3">
                            {[
                                ["Someone used Free flat white", "2 min ago"],
                                ["A regular came back for a 3rd visit", "Yesterday"],
                            ].map(([what, when]) => (
                                <li
                                    key={what}
                                    className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-ink/10 pt-3 text-sm"
                                >
                                    <span className="font-semibold">{what}</span>
                                    <span className="text-brand-ink/55">{when}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <Explainers
                        title="Your side: what happened, in plain words."
                        items={[
                            [
                                "A headline, not a chart",
                                "How many people grabbed your offer, and how many walked in.",
                            ],
                            [
                                "Who's new and who came back",
                                "The difference between a busy day and a growing shop.",
                            ],
                            [
                                "Your live offer, as they see it",
                                "Edit it, pause it or run it again from the same place.",
                            ],
                            ["As it happens", "Each scan at the counter shows up here."],
                        ]}
                    />
                </div>
            )}
        </>
    );
}
