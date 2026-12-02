import Link from "next/link";

import { GrabbedOffer } from "../home-parts";

// The offers page, drawn in mockups 77, 157 and 158.
//
// The ready ticket is GrabbedOffer, the same component the home page
// uses -- 77 and 81 draw the identical thing, so there is one of it.

export { GrabbedOffer };

export type Chip = { label: string; href: string; count: number; here: boolean };

// Ready, Used, Ran out, with their counts. Mockup 77 draws these as
// buttons with aria-pressed; they are links, because the brief asks
// for each to be linkable and to work with the back button, and a
// link is what a browser already knows how to do both with.
export function Filters({ chips }: { chips: Chip[] }) {
    return (
        <nav aria-label="Show" className="flex flex-wrap gap-2">
            {chips.map((chip) => (
                <Link
                    key={chip.href}
                    href={chip.href}
                    aria-current={chip.here ? "page" : undefined}
                    className={
                        chip.here
                            ? "inline-flex min-h-11 items-center rounded-full border-2 border-[#151412] bg-[#151412] px-4 text-[15px] font-semibold text-[#F4F0E6]"
                            : "inline-flex min-h-11 items-center rounded-full border-2 border-[#151412] px-4 text-[15px] font-semibold text-[#151412]"
                    }
                >
                    {chip.label} ({chip.count})
                </Link>
            ))}
        </nav>
    );
}

// A voucher that has been used, or whose offer ended: the same
// ticket, spent. No button, because there is nothing left to show.
export function SpentOffer({
    placeName,
    title,
    ended,
    href,
}: {
    placeName: string;
    title: string;
    ended: string;
    href: string;
}) {
    return (
        <li>
            <Link
                href={href}
                className="flex flex-col gap-2 rounded-[20px] bg-[#E8E2D3] px-6 py-[18px] text-[#4F4A42]"
            >
                <span className="text-[13px] font-semibold uppercase tracking-[1px]">
                    {placeName}
                </span>

                <span className="font-heading text-[23px] font-extrabold leading-[1.02] tracking-[-0.5px]">
                    {title}
                </span>

                <span className="text-[14px]">{ended}</span>
            </Link>
        </li>
    );
}

export function OffersHeader({ subtitle }: { subtitle: string }) {
    return (
        <div className="flex max-w-[560px] flex-col gap-1.5">
            <h1 className="m-0 font-heading text-[38px] font-extrabold leading-[0.96] tracking-[-1.1px]">
                Your offers
            </h1>

            <p className="m-0 text-[16px] text-[#4F4A42]">{subtitle}</p>
        </div>
    );
}

// The dashed panel from 157 and 158: a heading, a line, and the way
// on. 158 offers two ways, so it takes a list.
export function NothingPanel({
    title,
    line,
    actions,
}: {
    title: string;
    line: string;
    actions: { label: string; href: string; quiet?: boolean }[];
}) {
    return (
        <div className="flex max-w-[560px] flex-col items-start gap-3.5 rounded-[22px] border-2 border-dashed border-[#CFC8B8] px-6 py-7">
            <h2 className="m-0 font-heading text-[26px] font-extrabold leading-none tracking-[-0.6px]">
                {title}
            </h2>

            <p className="m-0 max-w-[460px] text-[16px] leading-[1.5] text-[#4F4A42]">{line}</p>

            {actions.map((action) => (
                <Link
                    key={action.href}
                    href={action.href}
                    className={
                        action.quiet
                            ? "inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-2 border-[#151412] px-6 font-heading text-[16px] font-extrabold text-[#151412]"
                            : "inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#151412] px-6 font-heading text-[16px] font-extrabold text-[#F4F0E6]"
                    }
                >
                    {action.label}
                </Link>
            ))}
        </div>
    );
}

// 77's footer: a nudge rather than an empty state, shown under a list
// that has something in it.
export function WantMore() {
    return (
        <section className="flex max-w-[560px] flex-col gap-2.5 rounded-[22px] bg-[#E8E2D3] p-[18px]">
            <span className="font-heading text-[19px] font-extrabold">Want more?</span>

            <span className="text-[15px] leading-[1.5] text-[#4F4A42]">
                Follow a place and you&apos;ll hear when it drops a new offer.
            </span>
        </section>
    );
}
