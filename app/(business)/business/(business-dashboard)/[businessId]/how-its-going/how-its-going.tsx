"use client";

import { useState } from "react";

import { busiestDays, DAYS, type Range } from "@/lib/how-its-going";

// The charts from docs/restyle/mockups/69-dashboard-how-its-going.html.
//
// A client component for one reason: "See these numbers as a table"
// is a real toggle, and the tables are the same figures the bars are
// drawn from rather than a second set fetched separately.

const CARD = "flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]";
const HEADING = "m-0 font-heading text-[22px] font-extrabold";
const CAPTION = "m-0 text-[15px] leading-[1.5] text-[#D9D4C8]";

export type Step = { label: string; value: number };

function Table({ head, rows }: { head: [string, string]; rows: [string, number][] }) {
    return (
        <table className="w-full border-collapse text-[15px]">
            <thead>
                <tr className="border-b border-[#4A463F] text-left text-[13px] uppercase tracking-[0.08em] text-[#A8A39A]">
                    <th scope="col" className="pb-2 font-semibold">{head[0]}</th>
                    <th scope="col" className="pb-2 text-right font-semibold">{head[1]}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(([label, value]) => (
                    <tr key={label} className="border-b border-[#4A463F]/50 last:border-0">
                        <th scope="row" className="py-2 text-left font-semibold">{label}</th>
                        <td className="py-2 text-right tabular-nums">{value}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

// A bar that runs along the row, sized against the first step.
function Along({ steps, asTable }: { steps: Step[]; asTable: boolean }) {
    const most = Math.max(...steps.map((s) => s.value), 1);

    if (asTable) {
        return <Table head={["Step", "People"]} rows={steps.map((s) => [s.label, s.value])} />;
    }

    return (
        <div className="flex flex-col gap-3">
            {steps.map((step) => (
                <div key={step.label} className="flex items-center gap-3">
                    <span className="flex-[0_0_112px] text-[15px] font-semibold sm:flex-[0_0_170px]">
                        {step.label}
                    </span>

                    <span
                        className="h-4 rounded-r bg-brand-accent"
                        style={{ width: `${Math.max((step.value / most) * 100, step.value > 0 ? 2 : 0)}%` }}
                    />

                    <span className="whitespace-nowrap text-[15px] font-semibold tabular-nums">
                        {step.value}
                    </span>
                </div>
            ))}
        </div>
    );
}

export function FromLookToVisit({
    steps,
    caption,
    turnUp,
    asTable,
}: {
    steps: Step[];
    caption: string;
    turnUp: string | null;
    asTable: boolean;
}) {
    // Four bars of nothing is not a funnel, it is a new business
    // being shown how little it has done.
    const anything = steps.some((s) => s.value > 0);

    return (
        <section className={CARD}>
            <h2 className={HEADING}>From a look to a visit</h2>

            {anything ? (
                <>
                    <p className={CAPTION}>{caption}</p>
                    <Along steps={steps} asTable={asTable} />
                    {turnUp && <p className={CAPTION}>{turnUp}</p>}
                </>
            ) : (
                <p className={CAPTION}>
                    Nothing to follow yet. Once somebody opens your page this
                    shows how far they got: a look, a tap, an offer grabbed, and
                    an offer used.
                </p>
            )}
        </section>
    );
}

export function WhereTheyFoundYou({
    found,
    caption,
    note,
    asTable,
}: {
    found: Step[];
    caption: string;
    note: string | null;
    asTable: boolean;
}) {
    const anything = found.some((f) => f.value > 0);

    return (
        <section className={CARD}>
            <h2 className={HEADING}>Where they found you</h2>

            {anything ? (
                <>
                    <Along steps={found} asTable={asTable} />
                    <p className={CAPTION}>{caption}</p>
                    {note && <p className={CAPTION}>{note}</p>}
                </>
            ) : (
                <p className={CAPTION}>
                    Nobody has been to your page yet. Put your link in your Instagram
                    bio and a poster in the window, and this will fill in.
                </p>
            )}
        </section>
    );
}

export function BusiestDays({
    byDay,
    caption,
    enough,
    asTable,
}: {
    byDay: Record<number, number>;
    caption: string;
    enough: boolean;
    asTable: boolean;
}) {
    // Monday first: a shop's week.
    const order = [1, 2, 3, 4, 5, 6, 0];
    const counts = order.map((dow) => ({ dow, people: byDay[dow] ?? 0 }));
    const most = Math.max(...counts.map((c) => c.people), 1);

    const ranked = busiestDays(byDay);
    const described =
        ranked[0].count > 0
            ? `People through the door by day of the week. ${ranked[0].day} is busiest with ${ranked[0].count}, ${ranked[1].day} next with ${ranked[1].count}.`
            : "People through the door by day of the week. Nothing yet.";

    return (
        <section className={CARD}>
            <h2 className={HEADING}>Your busiest days</h2>

            {!enough ? (
                <p className={CAPTION}>
                    Once you have a few weeks of visits, this will show which days
                    are your busiest.
                </p>
            ) : asTable ? (
                <Table
                    head={["Day", "People"]}
                    rows={counts.map((c) => [DAYS[c.dow], c.people])}
                />
            ) : (
                <>
                    <div className="flex h-[120px] items-end gap-0.5" role="img" aria-label={described}>
                        {counts.map((c) => (
                            <div
                                key={c.dow}
                                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                            >
                                <span
                                    className={`text-[14px] font-semibold tabular-nums ${
                                        c.people > 0 ? "" : "text-transparent"
                                    }`}
                                >
                                    {c.people}
                                </span>

                                <span
                                    className="w-[62%] max-w-[44px] rounded-t bg-brand-accent"
                                    style={{ height: `${Math.max((c.people / most) * 82, c.people > 0 ? 4 : 2)}px` }}
                                />
                            </div>
                        ))}
                    </div>

                    <div className="flex gap-0.5">
                        {counts.map((c) => (
                            <span key={c.dow} className="flex-1 text-center text-[13px] text-[#A8A39A]">
                                {DAYS[c.dow].slice(0, 3)}
                            </span>
                        ))}
                    </div>

                    <p className={CAPTION}>{caption}</p>
                </>
            )}
        </section>
    );
}

export function AsATable({ on, onChange }: { on: boolean; onChange: (next: boolean) => void }) {
    return (
        <div>
            <button
                type="button"
                aria-pressed={on}
                onClick={() => onChange(!on)}
                className="min-h-11 rounded-full border-2 border-[#4A463F] bg-transparent px-4 text-[15px] font-semibold text-brand-paper"
            >
                {on ? "See these numbers as charts" : "See these numbers as a table"}
            </button>
        </div>
    );
}

// Everything that answers to the toggle, so one press changes them
// all rather than each keeping its own idea of how it is shown.
export function Charts({
    steps,
    stepsCaption,
    turnUp,
    found,
    foundCaption,
    foundNote,
    byDay,
    daysCaption,
    enoughDays,
}: {
    steps: Step[];
    stepsCaption: string;
    turnUp: string | null;
    found: Step[];
    foundCaption: string;
    foundNote: string | null;
    byDay: Record<number, number>;
    daysCaption: string;
    enoughDays: boolean;
}) {
    const [asTable, setAsTable] = useState(false);

    return (
        <>
            <FromLookToVisit steps={steps} caption={stepsCaption} turnUp={turnUp} asTable={asTable} />
            <WhereTheyFoundYou found={found} caption={foundCaption} note={foundNote} asTable={asTable} />
            <BusiestDays byDay={byDay} caption={daysCaption} enough={enoughDays} asTable={asTable} />
            <AsATable on={asTable} onChange={setAsTable} />
        </>
    );
}

export type { Range };
