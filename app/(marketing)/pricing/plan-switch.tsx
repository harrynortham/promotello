"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

// The monthly/yearly switch the mockup draws, and the cards under it.
//
// The cards live here rather than on the page because a server
// component cannot hand a client one a render function -- only data
// crosses that line. So the page works out every price from
// lib/billing.ts and passes the result, and this decides which of the
// two to show.

export type PlanCard = {
    name: string;
    monthly: string;
    yearly: string;
    // Free costs nothing either way, so it says so instead of "a month".
    note?: string;
    trial: string;
    // What the card says when somebody switches to yearly. The
    // founding offer is a monthly price -- there is no yearly form of
    // it -- so a card promising a founding price while showing the
    // standard yearly one was promising something that does not
    // exist.
    yearlyTrial?: string;
    points: string[];
    cta: string;
    featured?: boolean;
    // The founding offer, said on the card it applies to rather than
    // only in the band underneath. Same badge as the home page's.
    badge?: string;
};

export function PlanSwitch({ plans, yearlyLabel }: { plans: PlanCard[]; yearlyLabel: string }) {
    const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");

    return (
        <>
            <div
                role="group"
                aria-label="Billing period"
                className="inline-flex gap-1 rounded-full bg-[#24221F] p-1"
            >
                {(
                    [
                        ["monthly", "Monthly"],
                        ["yearly", yearlyLabel],
                    ] as const
                ).map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={interval === value}
                        onClick={() => setInterval(value)}
                        className={`flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition-colors ${
                            interval === value
                                ? "bg-brand-paper text-brand-ink"
                                : "text-brand-paper/70 hover:text-brand-paper"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <div className="mt-8 flex flex-wrap gap-5">
                {plans.map((plan) => (
                    <div
                        key={plan.name}
                        className={`flex min-w-0 flex-[1_1_300px] flex-col rounded-[22px] p-8 ${
                            plan.featured
                                ? "bg-brand-paper text-brand-ink"
                                : "bg-[#24221F] text-brand-paper"
                        }`}
                    >
                        {plan.badge && interval === "monthly" && (
                            <span
                                className="mb-3 self-start rounded-[8px] bg-brand-accent px-3 py-1.5 font-heading text-[13px] font-extrabold uppercase tracking-[0.5px] text-brand-on-accent"
                                style={{ transform: "rotate(-2deg)" }}
                            >
                                {plan.badge}
                            </span>
                        )}

                        <h2 className="font-heading text-xl font-extrabold">{plan.name}</h2>

                        <p className="mt-2 font-heading text-5xl font-extrabold tracking-tight">
                            {interval === "yearly" ? plan.yearly : plan.monthly}
                        </p>

                        <p
                            className={`mt-1.5 text-sm ${
                                plan.featured ? "text-brand-ink/60" : "text-brand-paper/60"
                            }`}
                        >
                            {plan.note ?? (interval === "yearly" ? "a year" : "a month")}
                        </p>

                        <p className="mt-4 text-sm font-semibold">
                            {interval === "yearly" ? (plan.yearlyTrial ?? plan.trial) : plan.trial}
                        </p>

                        <ul
                            className={`mt-6 flex flex-col gap-2.5 text-[15px] leading-6 ${
                                plan.featured ? "text-brand-ink/75" : "text-[#D9D4C8]"
                            }`}
                        >
                            {plan.points.map((point) => (
                                <li key={point}>{point}</li>
                            ))}
                        </ul>

                        {/* The featured card is lime, so its button is
                            ink; the others are dark, so theirs is
                            paper. Both are the surface's own answer
                            (docs/restyle/DESIGN.md). */}
                        <Button
                            variant={plan.featured ? "ink" : "paper"}
                            block
                            className="mt-7"
                            render={<Link href="/business/register" />}
                            nativeButton={false}
                        >
                            {plan.cta}
                        </Button>
                    </div>
                ))}
            </div>
        </>
    );
}
