"use client";

import Link from "next/link";
import { SELECT, WithChevron } from "@/components/dark-field";

// Mockup 100. Where scanning the poster should take people.
//
// A target the business cannot use yet is shown, not hidden: the
// reason is the useful part, and so is the way to fix it.

export type TargetOption = {
    value: string;
    title: string;
    body: string;
    // Why it cannot be picked, and where to go and sort it.
    blocked?: { reason: string; fix?: { label: string; href: string } };
};

export type OfferChoice = {
    id: string;
    title: string;
    note: string | null;
    // Still being checked, so it cannot be pointed at yet. Listed
    // rather than hidden: it exists, and they are waiting for it.
    waiting?: boolean;
};

export function WhatItsFor({
    options,
    offers,
    target,
    offerId,
    onTarget,
    onOffer,
}: {
    options: TargetOption[];
    offers: OfferChoice[];
    target: string;
    offerId: string;
    onTarget: (value: string) => void;
    onOffer: (value: string) => void;
}) {
    return (
        <div className="flex flex-col gap-3">
            {options.map((option) => {
                const chosen = target === option.value;
                const blocked = Boolean(option.blocked);

                return (
                    <div
                        key={option.value}
                        className={`flex min-w-0 flex-1 flex-col gap-3 rounded-[20px] bg-[#24221F] p-4 ${
                            chosen ? "border-[3px] border-brand-accent" : "border-[3px] border-transparent"
                        } ${blocked ? "opacity-60" : ""}`}
                    >
                        <button
                            type="button"
                            disabled={blocked}
                            onClick={() => onTarget(option.value)}
                            className="flex cursor-pointer items-center gap-3.5 border-0 bg-transparent p-0 text-left font-[inherit] text-brand-paper disabled:cursor-not-allowed"
                        >
                            <span
                                aria-hidden="true"
                                className={`flex size-6 flex-none items-center justify-center rounded-full border-2 ${
                                    chosen ? "border-brand-accent bg-brand-accent" : "border-[#4A463F]"
                                }`}
                            >
                                {chosen && <span className="size-2.5 rounded-full bg-[#151412]" />}
                            </span>

                            <span className="flex min-w-0 flex-col gap-1">
                                <span className="font-heading text-[20px] font-extrabold leading-[1.05]">
                                    {option.title}
                                </span>
                                <span className="text-[15px] text-[#A8A39A]">{option.body}</span>
                            </span>
                        </button>

                        {option.blocked && (
                            <p className="m-0 flex flex-wrap items-center gap-2.5 text-[15px] text-[#D9D4C8]">
                                {option.blocked.reason}
                                {option.blocked.fix && (
                                    <Link
                                        href={option.blocked.fix.href}
                                        className="rounded-full bg-brand-accent px-3 py-1.5 font-heading text-[13px] font-extrabold text-[#151412] no-underline"
                                    >
                                        {option.blocked.fix.label}
                                    </Link>
                                )}
                            </p>
                        )}

                        {/* Which offer, once that is the answer. Live
                            and scheduled both: a poster for a sale that
                            starts Monday is made on Friday. */}
                        {chosen && option.value === "offer" && offers.length > 0 && (
                            <div className="flex flex-col gap-2">
                                <label htmlFor="n-offer" className="text-[14px] font-semibold">
                                    Which offer?
                                </label>
                                <WithChevron>
                                <select
                                    id="n-offer"
                                    value={offerId}
                                    onChange={(event) => onOffer(event.target.value)}
                                    className={SELECT}
                                >
                                    {offers.map((offer) => (
                                        <option
                                            key={offer.id}
                                            value={offer.id}
                                            disabled={offer.waiting}
                                            className="text-[#151412]"
                                        >
                                            {offer.title}
                                            {offer.waiting
                                                ? " — waiting for approval"
                                                : offer.note
                                                    ? ` (${offer.note})`
                                                    : ""}
                                        </option>
                                    ))}
                                </select>
                                </WithChevron>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
