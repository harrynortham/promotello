import Link from "next/link";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// "Stamp cards issued" (mockup 152): every card a customer is carrying
// and how far along it is, paged.
//
// The code is the point of the list. It is what a customer shows to be
// stamped, so it reads first, in monospace with the letters spaced --
// somebody is comparing it against a phone screen.

export type IssuedCard = {
    id: string;
    card_code: string;
    stamps: number;
    rewards_redeemed: number;
    created_at: string;
    finished_at: string | null;
    // The card this one is on, which is not always the one being
    // handed out: a business sees out every closed card its customers
    // are still holding.
    required: number;
};

const JOINED = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: DEFAULT_TIME_ZONE,
});

// 10px, 3px apart, lime when collected and #3A3731 when not. Capped so
// a twenty-stamp card does not push the date off a narrow row.
function Dots({ stamps, required }: { stamps: number; required: number }) {
    return (
        <span className="flex shrink-0 gap-[3px]" aria-hidden="true">
            {Array.from({ length: required }, (_, index) => (
                <span
                    key={index}
                    className="size-[10px] rounded-full"
                    style={{ backgroundColor: index < stamps ? "#C8F53C" : "#3A3731" }}
                />
            ))}
        </span>
    );
}

export function CardsIssued({
    cards,
    total,
    pager,
}: {
    cards: IssuedCard[];
    total: number;
    // The page's own pager, which carries the other list's page along
    // so moving one does not reset the other.
    pager: React.ReactNode;
}) {
    return (
        <section className="mt-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="flex flex-col gap-1">
                    <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
                        Stamp cards issued
                    </h2>

                    <p className="max-w-[560px] text-[16px] leading-[1.5] text-[#F4F0E6]">
                        Every card a customer is carrying and how far along it is. The code is
                        what they show you to be stamped.
                    </p>
                </div>

                <p className="text-[14px] text-[#A8A39A]">
                    {total} {total === 1 ? "card" : "cards"}
                </p>
            </div>

            <ul className="mt-4 flex flex-col">
                {cards.map((card) => {
                    const { required } = card;
                    const ready = card.stamps >= required && !card.finished_at;

                    return (
                        <li
                            key={card.id}
                            className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5 border-t border-[#3A3731] py-3"
                        >
                            <span className="font-mono text-[15px] font-semibold tracking-[2px] text-[#F4F0E6]">
                                {card.card_code}
                            </span>

                            {ready && (
                                <span className="rounded-full bg-[#C8F53C] px-2.5 py-[3px] text-[12px] font-semibold text-[#151412]">
                                    Reward ready
                                </span>
                            )}

                            {card.finished_at && (
                                <span className="rounded-full bg-[#3A3731] px-2.5 py-[3px] text-[12px] font-semibold text-[#D9D4C8]">
                                    Finished
                                </span>
                            )}

                            {card.rewards_redeemed > 0 && (
                                <span className="text-[14px] text-[#A8A39A]">
                                    {card.rewards_redeemed}{" "}
                                    {card.rewards_redeemed === 1 ? "reward" : "rewards"} so far
                                </span>
                            )}

                            {/* The dots and everything after them sit to
                                the right on a wide row, and wrap under
                                the code on a phone. */}
                            <span className="ml-auto flex flex-wrap items-center gap-x-[18px] gap-y-2">
                                <Dots stamps={Math.min(card.stamps, required)} required={required} />

                                <span className="text-[14px] font-semibold text-[#F4F0E6]">
                                    {Math.min(card.stamps, required)} of {required}
                                </span>

                                <span className="text-[13px] text-[#A8A39A]">
                                    Joined {JOINED.format(new Date(card.created_at))}
                                </span>

                                <Link
                                    href={`/stamp/${card.card_code}`}
                                    className="inline-flex h-11 items-center rounded-full border-2 border-[#4A463F] px-4 text-[14px] font-semibold text-[#F4F0E6]"
                                >
                                    Show card
                                </Link>
                            </span>
                        </li>
                    );
                })}
            </ul>

            {pager}
        </section>
    );
}
