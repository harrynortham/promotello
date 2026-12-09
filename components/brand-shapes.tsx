import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

// The four shapes the restyle repeats (docs/restyle/DESIGN.md).
//
// Built once here so a ticket on the shop page, a ticket in a social
// post and a ticket on the dashboard are the same object rather than
// three near-misses. The mockups draw each of these inline; the
// numbers below are read from them.

// An offer is a ticket: notched sides, and a dashed tear line above
// whatever you do with it.
//
// The notch is a mask rather than a border, which is the only way to
// bite a hole out of a background that might be a colour, a photo or
// a gradient. Two circles, one from each side, the radius matched to
// the size.
export function Ticket({
    children,
    notch = 12,
    className,
}: {
    children: ReactNode;
    // 12 at card size, bigger on a poster or a 1080px post.
    notch?: number;
    className?: string;
}) {
    // Position, size and repeat belong to the mask shorthand, not to
    // mask-image: passing the whole thing as maskImage made the
    // browser throw all of it away, so the notches never cut.
    const image = [
        `radial-gradient(circle ${notch}px at 0 50%, #0000 98%, #000)`,
        `radial-gradient(circle ${notch}px at 100% 50%, #0000 98%, #000)`,
    ].join(", ");

    const mask = {
        maskImage: image,
        maskPosition: "left, right",
        maskSize: "51% 100%",
        maskRepeat: "no-repeat",
        WebkitMaskImage: image,
        WebkitMaskPosition: "left, right",
        WebkitMaskSize: "51% 100%",
        WebkitMaskRepeat: "no-repeat",
    };

    return (
        <div className={cn("rounded-[22px]", className)} style={mask}>
            {children}
        </div>
    );
}

// The line a ticket tears along. Above the action, never below it.
export function TearLine({ className }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={cn("border-t-2 border-dashed border-brand-ink/30", className)}
        />
    );
}

// A small tilted label for status. Three to five degrees: past that it
// reads as broken rather than as stuck on.
//
// It was the only thing on a page allowed to lean, under a rule that
// stood for part of 9 December 2026. Tilts are allowed and used
// lightly now -- a picture of the product can lean a couple of
// degrees, a pair leans opposite ways -- and text blocks, buttons,
// forms and whole sections still sit straight (docs/restyle/DESIGN.md,
// Tilts).
export function Sticker({
    children,
    tilt = -4,
    className,
}: {
    children: ReactNode;
    tilt?: number;
    className?: string;
}) {
    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full bg-brand-accent px-3 py-1",
                "text-xs font-semibold text-brand-on-accent",
                className,
            )}
            style={{ transform: `rotate(${tilt}deg)` }}
        >
            {children}
        </span>
    );
}

// A pill, at least 44px tall, which is the smallest thing a thumb hits
// reliably.
export function Pill({
    children,
    tone = "accent",
    className,
    style,
}: {
    children: ReactNode;
    tone?: "accent" | "ink" | "paper";
    className?: string;
    // For a shop's own colour, which comes out of the database and so
    // cannot be a class.
    style?: CSSProperties;
}) {
    const tones = {
        accent: "bg-brand-accent text-brand-on-accent",
        ink: "bg-brand-ink text-brand-paper",
        paper: "bg-brand-paper text-brand-ink border border-brand-ink/15",
    };

    return (
        <span
            className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6",
                "font-semibold",
                tones[tone],
                className,
            )}
            style={style}
        >
            {children}
        </span>
    );
}

// A number worth looking at, with the word above it rather than below.
// Words before numbers is the voice rule, and this is where it shows.
export function NumberTile({
    label,
    value,
    note,
    className,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn("rounded-[22px] bg-brand-paper p-5", className)}>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-ink/60">
                {label}
            </p>
            <p className="mt-2 font-heading text-4xl font-extrabold leading-none tracking-tight">
                {value}
            </p>
            {note && <p className="mt-1.5 text-sm text-brand-ink/65">{note}</p>}
        </div>
    );
}
