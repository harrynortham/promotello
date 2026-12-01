import Image from "next/image";
import Link from "next/link";
import { FiArrowRight, FiGift, FiStar } from "react-icons/fi";

import { StampCardStamps } from "@/components/stamp-card-stamps";

import type { CustomerStampCardCard } from "./cards";
import { storedImage } from "@/lib/images";
import { cardLine } from "@/lib/stamp-card-state";

// A stamp card in brief, the same shape as a compact voucher. Opens the
// card on the stamp cards page, where its QR code is.
export function StampCardTile({ card }: { card: CustomerStampCardCard }) {

    return (
        <Link
            href={`/dashboard/stamp-cards#${card.programId}`}
            className="group flex overflow-hidden rounded-xl border border-brand-ink/10 bg-white transition hover:shadow-md"
        >
            <div className="relative flex w-24 shrink-0 items-center justify-center bg-[#E8E2D3] sm:w-28">
                {storedImage(card.business?.logo_url) ? (
                    <Image src={storedImage(card.business?.logo_url)!} alt="" fill sizes="112px" className="object-cover" />
                ) : (
                    <FiStar aria-hidden="true" className="size-7 text-brand-accent-text" />
                )}
            </div>

            <div className="min-w-0 flex-1 p-4">
                <p className="truncate text-sm text-brand-ink/70">{card.business?.name ?? "Business"}</p>
                <p className="mt-0.5 line-clamp-2 font-semibold leading-snug">
                    {cardLine(card.stampsRequired, card.reward)}
                </p>

                <div className="mt-3">
                    <StampCardStamps
                        stamps={card.stamps}
                        required={card.stampsRequired}
                        size="sm"
                        colour={card.cardColour}
                        header={card.cardHeader}
                        accent={card.cardAccent}
                        icon={card.stampIcon}
                    />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                    {card.rewardReady ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-brand-accent/10 px-2.5 py-1 text-sm font-semibold text-brand-accent-text">
                            <FiGift aria-hidden="true" />
                            Reward ready
                        </span>
                    ) : (
                        <span className="text-sm text-brand-ink/70">
                            {card.stamps} of {card.stampsRequired} stamps{!card.active && " · paused"}
                        </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-accent-text group-hover:underline">
                        Show card
                        <FiArrowRight aria-hidden="true" />
                    </span>
                </div>
            </div>
        </Link>
    );
}
