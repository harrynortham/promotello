import Link from "next/link";

import { OfferCard } from "@/components/cards/offer-card";
import { StampCard } from "@/components/cards/stamp-card";
import { CARD_PALETTE } from "@/lib/card-design";
import { initialsOf } from "@/lib/shop-initials";

// The customer's home before they hold anything: no stamp card, no
// offer, no place followed (mockups 216 and 217).
//
// What was here was three headings announcing three absences, each
// with a dashed box and a button, two of them pointing at different
// pages. Somebody's first screen said what they did not have three
// times over and never said what the thing does. This says how one
// arrives, in the three steps it actually takes, and shows the two
// things that land.

const STEPS = [
    {
        title: "Spot a poster or a link",
        line: "On the counter or in the window of a place you like, or in their Instagram bio.",
    },
    {
        title: "Scan it or tap it",
        line: "Point your phone's camera at the QR code. There's no app to download.",
    },
    {
        title: "It lands here",
        line: "One tap adds the offer or the stamp card. Then show it when you pay.",
    },
] as const;

export function NothingYetHome({ greeting }: { greeting: string }) {
    return (
        <div className="flex flex-col gap-[18px] lg:gap-6">
            <div className="flex flex-col gap-1 lg:gap-1.5">
                <h1 className="m-0 font-heading text-[38px] font-extrabold leading-[0.96] tracking-[-1.2px] lg:text-[64px] lg:leading-[0.94] lg:tracking-[-2.2px]">
                    {greeting}
                </h1>

                <p className="m-0 text-[16px] leading-[normal] text-[#4F4A42] lg:text-[18px]">
                    You&rsquo;re in. Nothing here yet, so here&rsquo;s how it fills up.
                </p>
            </div>

            {/* One column on a phone; on a desktop the steps and the
                pictures sit side by side, 72px apart (217). */}
            <div className="flex flex-col gap-[18px] lg:mt-3 lg:flex-row lg:flex-wrap lg:items-start lg:gap-x-[72px] lg:gap-y-8">
                <section className="flex min-w-0 flex-col gap-1 lg:max-w-[560px] lg:flex-[1_1_420px]">
                    <h2 className="m-0 mb-2 font-heading text-[24px] font-extrabold leading-none tracking-[-0.7px] lg:text-[30px]">
                        Get your first one
                    </h2>

                    {/* A rule above each step and under the last, so
                        the three read as one list rather than three
                        boxes -- which is what the page had too many
                        of. */}
                    <ol className="m-0 flex list-none flex-col border-b border-[#CFC8B8] p-0">
                        {STEPS.map((step, index) => (
                            <li
                                key={step.title}
                                className="flex items-start gap-[14px] border-t border-[#CFC8B8] py-4"
                            >
                                <span
                                    aria-hidden="true"
                                    className="flex size-[34px] flex-none items-center justify-center rounded-[50%] bg-[#151412] font-heading text-[16px] font-extrabold text-brand-paper"
                                >
                                    {index + 1}
                                </span>

                                <span className="flex flex-col gap-[3px] leading-[normal]">
                                    <strong className="font-heading text-[18px] font-extrabold leading-[1.1] tracking-[-0.3px] lg:text-[20px]">
                                        {step.title}
                                    </strong>

                                    <span className="text-[15.5px] leading-[1.5] text-[#4F4A42]">
                                        {step.line}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ol>

                    <Link
                        href="/me/how-it-works"
                        className="mt-1.5 inline-flex min-h-11 w-fit items-center self-start text-[15.5px] font-semibold leading-[normal] text-[#151412] underline underline-offset-[3px]"
                    >
                        How Promotello works
                    </Link>
                </section>

                <section
                    aria-label="What you'll see here"
                    className="flex w-full min-w-0 flex-col gap-3 lg:max-w-[400px] lg:flex-[0_1_400px]"
                >
                    <span className="text-[12px] font-semibold uppercase leading-[normal] tracking-[1.2px] text-[#4F4A42]">
                        What lands here, for example
                    </span>

                    {/* Pictures of the two things, not offers anybody
                        can take: aria-hidden, nothing to press, and
                        the label above survives for a screen reader.
                        The lean is the mockup's, on wrappers, so the
                        cards themselves stay the shared drawing. */}
                    <div
                        aria-hidden="true"
                        className="flex flex-col gap-[18px] px-2.5 py-1.5 lg:px-1.5 lg:py-2"
                    >
                        <div className="rotate-[-2deg]">
                            <StampCard
                                use="picture"
                                colour={CARD_PALETTE.mint}
                                place={{ name: "Sharp Barbers", initials: initialsOf("Sharp Barbers") }}
                                headline="One more and your next cut is half price"
                                stamps={4}
                                required={5}
                                icon="scissors"
                                line="4 of 5 stamps"
                            />
                        </div>

                        <div className="rotate-[2deg]">
                            <OfferCard
                                use="picture"
                                colour={CARD_PALETTE.tangerine}
                                place={{ name: "Odd Sock Coffee", initials: initialsOf("Odd Sock Coffee") }}
                                headline="Free flat white with any breakfast"
                                line="Pop in before 11, weekdays."
                                code="P5WV6U"
                            />
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
