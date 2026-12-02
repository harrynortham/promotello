"use client";

import type { ReactNode } from "react";

// The pieces mockup 60 and mockup 150 are drawn from. Every value
// here is one of theirs, read off the rendered page rather than
// guessed from a token: panels #24221F at 24 radius and 24 padding
// with a 16 gap, headings 22/800, labels 14/600, fields 52 high at
// 14 radius in paper, hints 13px #A8A39A.

export const PANEL = "flex flex-col gap-4 rounded-[24px] bg-[#24221F] p-6";

export const FIELD =
    "h-[52px] w-full rounded-[14px] bg-[#F4F0E6] px-4 text-[16px] text-[#151412] placeholder:text-[#151412]/45 disabled:opacity-60";

// A description is the one field that is not one line.
export const AREA =
    "min-h-[120px] w-full rounded-[14px] bg-[#F4F0E6] p-4 text-[16px] leading-[1.45] text-[#151412] placeholder:text-[#151412]/45";

export const LABEL = "text-[14px] font-semibold text-[#F4F0E6]";

export const HINT = "text-[13px] leading-[1.35] text-[#A8A39A]";

export function Panel({ children }: { children: ReactNode }) {
    return <section className={PANEL}>{children}</section>;
}

export function PanelHeading({ children }: { children: ReactNode }) {
    return (
        <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
            {children}
        </h2>
    );
}

// Label, control, then whatever the field has to say for itself.
// Two of these sit side by side above the breakpoint; one below it.
export function Field({
    id,
    label,
    hint,
    error,
    children,
}: {
    id: string;
    label: string;
    hint?: ReactNode;
    error?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={id} className={LABEL}>
                {label}
            </label>

            {children}

            {error}
            {hint && <p className={HINT}>{hint}</p>}
        </div>
    );
}

// The two-across grid the mockup uses inside a panel. One column on a
// phone, which is what mockup 150 draws.
export function Pair({ children }: { children: ReactNode }) {
    return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}
