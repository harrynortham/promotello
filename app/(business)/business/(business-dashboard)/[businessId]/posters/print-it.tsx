import type { ReactNode } from "react";
import Link from "next/link";
import { POSTER_SIZES } from "@/lib/poster-sizes";
import { StepBar } from "./step-bar";

// Mockup 102. The poster is made; this is what to do with it.
//
// Print and Download open /poster/<id>, which is the page that has the
// print stylesheet and records that a poster was actually printed.
// Printing from inside the dashboard would put the rail and the tabs
// on the sheet.

const LEAD =
    "inline-flex min-h-[52px] items-center rounded-full bg-brand-accent px-[26px] font-heading text-base font-extrabold text-[#151412]";

const QUIET =
    "inline-flex min-h-[52px] items-center rounded-full border-2 border-[#4A463F] px-[26px] text-[15px] font-semibold text-brand-paper";

const SIZE_PILL = "min-h-[46px] rounded-full border-2 px-[18px] text-[15px] font-semibold";

const CHECKS = [
    "Scan the printed sheet with your own phone.",
    "Print at full size, not “fit to page”.",
    "Put it at eye level, facing the pavement.",
    "Keep it out of direct glare so cameras can read it.",
];

export function PrintIt({
    name,
    codeId,
    businessId,
    size,
    justMade = false,
    sheet,
}: {
    name: string;
    codeId: string;
    businessId: string;
    size: string;
    // Straight off the third step, or opened again later.
    justMade?: boolean;
    // The real poster, rendered by the server.
    sheet: ReactNode;
}) {
    const base = `/business/${businessId}/posters`;
    const printHref = `/poster/${codeId}?size=${size}`;

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <Link
                href={base}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-semibold no-underline"
            >
                ‹ QR posters
            </Link>

            {/* The third step when the poster has just been made; a
                screen of its own when it is opened again later. */}
            {justMade && <StepBar at={2} />}

            <div className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                    Print it
                </h1>
                <p className="m-0 text-[17px] text-[#D9D4C8]">
                    Saved as &ldquo;{name}&rdquo;. Print it now, or come back to it
                    whenever you like.
                </p>
            </div>

            {/* Two columns, as the mockup draws them: the sheet and
                what to do with it on the left, the notes beside it. */}
            <div className="flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_460px] flex-col gap-4">
                    <div className="flex flex-wrap gap-2.5">
                        <Link href={printHref} className={LEAD}>
                            Print
                        </Link>
                        <Link href={`${base}/${codeId}/image?size=${size}`} className={QUIET}>
                            Download as an image
                        </Link>
                    </div>

                    <div className="flex flex-col gap-2">
                        <span className="text-[14px] font-semibold">Paper</span>
                        <div className="flex flex-wrap gap-2">
                            {POSTER_SIZES.map((one) => (
                                <Link
                                    key={one.value}
                                    href={`${base}/${codeId}/print?size=${one.value}`}
                                    className={`${SIZE_PILL} inline-flex items-center ${
                                        size === one.value
                                            ? "border-brand-paper bg-brand-paper text-[#151412]"
                                            : "border-[#4A463F] text-brand-paper"
                                    }`}
                                >
                                    {one.label}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {sheet}
                </div>

                <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-4">
                    {/* Paper, not ink: the mockup gives the checks the
                        light panel, so they read as the thing to do
                        rather than another note. */}
                    <section className="flex flex-col gap-3 rounded-[24px] bg-brand-paper p-6 text-[#151412]">
                        <h2 className="m-0 font-heading text-[22px] font-extrabold leading-[1.05]">
                            Before it goes up
                        </h2>
                        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-[1.5]">
                            {CHECKS.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    </section>

                    <section className="flex flex-col gap-3 rounded-[24px] bg-[#24221F] p-6">
                        <h2 className="m-0 font-heading text-[22px] font-extrabold leading-[1.05]">
                            No printer?
                        </h2>
                        <p className="m-0 text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Download the image and take it to any print shop, or send it
                            to a friend who has one.
                        </p>
                    </section>

                    <section className="flex flex-col gap-3 rounded-[24px] bg-[#24221F] p-6">
                        <h2 className="m-0 font-heading text-[22px] font-extrabold leading-[1.05]">
                            What&apos;s next
                        </h2>
                        <div className="flex flex-wrap gap-2.5">
                            <Link href={`${base}/new`} className={QUIET}>
                                Make another poster
                            </Link>
                            <Link href={base} className={QUIET}>
                                Back to my posters
                            </Link>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
