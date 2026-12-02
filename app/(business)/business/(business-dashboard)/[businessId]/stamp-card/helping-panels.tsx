import Link from "next/link";
import { FiPrinter } from "react-icons/fi";

// The two panels at the foot of the stamp card page (mockup 151):
// how the thing works, and the sheet for whoever is serving.
//
// Static, where this used to be a dialog behind a "How it works"
// button in the page header. A business reading this page for the
// first time should not have to open anything to find out what a
// stamp card is, and the printed sheet is not a header action -- it
// belongs beside the explanation of what it explains.

const STEPS = [
    "Customers add your card from your page or a poster.",
    "They show it when they pay.",
    "You scan it from Home to add a stamp.",
    "When it's full, they get the reward and the card starts again.",
];

export function HelpingPanels({ businessId }: { businessId: string }) {
    return (
        <div className="mt-[18px] grid gap-[18px] lg:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-[24px] bg-[#24221F] p-6">
                <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
                    How it works
                </h2>

                <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[16px] leading-[1.5] text-[#F4F0E6] marker:text-[#A8A39A]">
                    {STEPS.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
            </section>

            <section className="flex flex-col items-start gap-3 rounded-[24px] bg-[#24221F] p-6">
                <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
                    For whoever&apos;s serving
                </h2>

                <p className="text-[16px] leading-[1.5] text-[#F4F0E6]">
                    One sheet that shows how to stamp a card. Print it once and stick it up out
                    back.
                </p>

                <Link
                    href={`/staff-guide/${businessId}`}
                    className="inline-flex h-[52px] items-center gap-2 rounded-full border-2 border-[#4A463F] px-[22px] text-[16px] font-semibold text-[#F4F0E6]"
                >
                    <FiPrinter aria-hidden="true" />
                    Print the staff guide
                </Link>
            </section>
        </div>
    );
}
