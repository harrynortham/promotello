import Link from "next/link";
import { FiPrinter } from "react-icons/fi";

// The explaining panels on the stamp card page. Which two show
// depends on whether there is a card, and the mockups are consistent
// about it:
//
//   no card yet (151, 155)  How it works + For whoever's serving,
//                           across the foot in two columns
//   a card (152, 153, 156)  Swapping cards + For whoever's serving,
//                           down the right of the card panel
//
// "How it works" is for somebody who has never had one; "Swapping
// cards" answers the question they have once they do, which is what
// happens to the people holding the old one. Neither is worth the
// room when it is not the question being asked.
//
// Static, where "How it works" used to be a dialog behind a button in
// the page header. A business reading this page for the first time
// should not have to open anything to find out what a stamp card is,
// and the printed sheet is not a header action -- it belongs beside
// the explanation of what it explains.

const SWAPPING = [
    "Start a new card. It goes on offer.",
    "The old one stops taking new people.",
    "Anyone holding the old one keeps their stamps and finishes it.",
];

const STEPS = [
    "Customers add your card from your page or a poster.",
    "They show it when they pay.",
    "You scan it from Home to add a stamp.",
    "When it's full, they get the reward and the card starts again.",
];

// The explaining panel is cream and the printed-sheet panel is dark,
// in both 151 and 152. They are not two of the same thing: one is the
// thing being explained, the other is a job to go and do.
const PANEL = "flex flex-col gap-3 rounded-[24px] p-6";
const PAPER = `${PANEL} bg-[#F4F0E6] text-[#151412]`;
const DARK = `${PANEL} bg-[#24221F] text-[#F4F0E6]`;
const HEADING = "m-0 font-heading text-[22px] font-extrabold leading-[1.05]";
const STEP_LIST = "m-0 flex list-decimal flex-col gap-1.5 pl-5 text-[15px] leading-[1.5]";

export function HelpingPanels({
    businessId,
    hasCard,
}: {
    businessId: string;
    hasCard: boolean;
}) {
    return (
        <div className={hasCard ? "flex flex-col gap-[18px]" : "mt-[18px] grid gap-[18px] lg:grid-cols-2"}>
            <section className={PAPER}>
                <h2 className={HEADING}>{hasCard ? "Swapping cards" : "How it works"}</h2>

                <ol className={STEP_LIST}>
                    {(hasCard ? SWAPPING : STEPS).map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
            </section>

            <section className={`${DARK} items-start`}>
                <h2 className={HEADING}>For whoever&apos;s serving</h2>

                <p className="m-0 text-[15px] leading-[1.5]">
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
