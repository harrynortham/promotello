import Link from "next/link";

import { StampCard } from "@/components/stamp-card";

// "You haven't got a stamp card yet" (mockups 151 and 155).
//
// This replaces the card builder, which used to sit inline on this
// page. Building a card is three steps on its own route now
// (mockups 96 to 98), and a page that opens with a form asks a
// business to fill one in before it has been told what for.
//
// So: what it is, the three steps it takes, and an example of the
// thing itself -- which is the shared StampCard, drawn with the
// business's own name so the example is theirs.

const STEPS = [
    { title: "The deal", sub: "How many stamps, and what they get." },
    { title: "The look", sub: "Your colour and a stamp shape." },
    { title: "Check and start", sub: "One last look, then it's on offer." },
];

export function NoCardYet({
    businessId,
    businessName,
    businessLogoUrl,
}: {
    businessId: string;
    businessName: string;
    businessLogoUrl: string | null;
}) {
    return (
        <section className="mt-8 grid items-start gap-8 rounded-[24px] bg-[#24221F] p-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex flex-col gap-[18px]">
                <h2 className="font-heading text-[34px] font-extrabold leading-[1.05] tracking-[-0.8px] text-[#F4F0E6]">
                    You haven&apos;t got a stamp card yet
                </h2>

                <p className="max-w-[620px] text-[16px] leading-[1.5] text-[#D9D4C8]">
                    A card your regulars keep on their phone. Three short steps and it&apos;s
                    ready for your first customer.
                </p>

                <ol className="flex flex-col gap-3">
                    {STEPS.map((step, index) => (
                        <li key={step.title} className="flex items-start gap-3">
                            <span
                                aria-hidden="true"
                                className="mt-px flex size-7 shrink-0 items-center justify-center rounded-full bg-[#3A3731] text-[13px] font-bold text-[#F4F0E6]"
                            >
                                {index + 1}
                            </span>

                            <span className="flex flex-col">
                                <span className="text-[16px] font-bold text-[#F4F0E6]">
                                    {step.title}
                                </span>
                                <span className="text-[15px] text-[#A8A39A]">{step.sub}</span>
                            </span>
                        </li>
                    ))}
                </ol>

                <Link
                    href={`/business/${businessId}/stamp-card/new`}
                    className="mt-1 inline-flex h-[52px] w-fit items-center rounded-full bg-[#C8F53C] px-[26px] text-[17px] font-extrabold text-[#151412]"
                >
                    Start a stamp card
                </Link>
            </div>

            {/* Theirs, not a stock one: the name and the logo are the
                business's, and only the deal is made up. */}
            <div className="flex flex-col gap-2">
                <StampCard
                    businessName={businessName}
                    logoUrl={businessLogoUrl}
                    stampsRequired={8}
                    // StampCard composes "8 stamps for <this>", so
                    // this is the reward alone. See the note in the
                    // commit about what the mockups put here.
                    reward="a free coffee"
                    stamps={3}
                    qr={false}
                    narrow
                />

                <p className="text-[13px] text-[#A8A39A]">
                    An example. Yours has your name and your colour.
                </p>
            </div>
        </section>
    );
}
