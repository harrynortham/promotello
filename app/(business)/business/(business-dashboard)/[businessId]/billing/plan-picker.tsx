"use client";

import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FiCheck } from "react-icons/fi";

import { SubmitButton } from "@/components/submit-button";
import { plans, type PlanKey } from "@/lib/billing";
import { changePlan, startCheckout } from "./actions";

// The three cards and the Monthly / Yearly switch
// (docs/restyle/mockups/73). Prices come from lib/billing.ts and the
// lists from lib/plan-features.ts; nothing here is typed in.
//
// The switch is the only reason this is a client component. Each card
// still posts to the same server actions as before -- startCheckout
// for a business with no plan, changePlan for one moving between
// them -- and neither action is changed.

export type PlanCard = {
    tier: "free" | "pro" | "growth";
    monthly: PlanKey | null;
    yearly: PlanKey | null;
    includes: string[];
};

export function PlanPicker({
    businessId,
    cards,
    currentPlan,
    currentTier,
    trialEligible,
    foundingLimit,
}: {
    businessId: string;
    cards: PlanCard[];
    currentPlan: PlanKey | null;
    // Passed in, not worked out from currentPlan: a subscription
    // whose price id we cannot map has a null plan key and is still
    // not on Free. Deriving it here put "Your plan" on the Free card
    // for a business paying for Pro.
    currentTier: "free" | "pro" | "growth";
    trialEligible: boolean;
    foundingLimit: number;
}) {
    const [yearly, setYearly] = useState(
        currentPlan ? currentPlan.endsWith("_yearly") : false,
    );

    return (
        <div>
            {/* Monthly / Yearly, as one pill with the chosen half
                filled. Free has no interval, so it ignores this. */}
            <div className="inline-flex items-center gap-1 rounded-full bg-[#24221F] p-1">
                {[
                    { label: "Monthly", on: !yearly },
                    { label: "Yearly", on: yearly },
                ].map((half) => (
                    <button
                        key={half.label}
                        type="button"
                        aria-pressed={half.on}
                        onClick={() => setYearly(half.label === "Yearly")}
                        className={`min-h-9 rounded-full px-4 text-sm font-semibold transition ${
                            half.on
                                ? "bg-brand-accent text-brand-on-accent"
                                : "text-[#A8A39A] hover:text-brand-paper"
                        }`}
                    >
                        {half.label}
                    </button>
                ))}
            </div>

            <div className="mt-5 flex flex-col gap-4">
                {cards.map((card) => {
                    const key = yearly ? (card.yearly ?? card.monthly) : card.monthly;
                    const plan = key ? plans[key] : null;
                    const isCurrent = card.tier === currentTier;
                    const founding = key === "pro_founding_monthly";

                    return (
                        <section
                            key={card.tier}
                            className={`flex flex-wrap items-start gap-6 rounded-[24px] p-6 ${
                                isCurrent
                                    ? "border-2 border-brand-accent bg-[#24221F]"
                                    : "border border-brand-paper/10 bg-[#24221F]"
                            }`}
                        >
                            <div className="flex min-w-0 flex-[1_1_200px] flex-col">
                              <div className="flex items-start justify-between gap-3">
                                <h3 className="font-heading text-xl font-extrabold tracking-[-0.4px]">
                                    {card.tier === "free"
                                        ? "Free"
                                        : card.tier === "pro"
                                          ? "Pro"
                                          : "Growth"}
                                </h3>

                                {isCurrent && (
                                    <span className="rounded-full bg-brand-accent px-3 py-1 text-xs font-semibold text-brand-on-accent">
                                        Your plan
                                    </span>
                                )}
                              </div>

                              <p className="mt-3 font-heading text-[32px] font-extrabold leading-none tracking-[-1px]">
                                {card.tier === "free" ? "£0" : (plan?.price ?? "—")}
                            </p>
                              <p className="mt-1 text-sm text-[#A8A39A]">
                                {card.tier === "free"
                                    ? "for good"
                                    : founding
                                      ? "a month, founding price"
                                      : plan
                                        ? `a ${plan.interval}`
                                        : ""}
                              </p>

                              {/* "Locked for life", "2 months free" --
                                  the note lib/billing.ts keeps beside
                                  each price, which is the part of the
                                  offer a price alone does not say. */}
                              {plan?.note && (
                                  <p className="mt-2 text-sm font-semibold text-brand-accent">
                                      {plan.note}.
                                  </p>
                              )}
                            </div>

                            <ul className="flex min-w-0 flex-[2_1_280px] flex-col gap-2">
                                {card.includes.map((line) => (
                                    <li key={line} className="flex gap-2 text-sm leading-6 text-[#D9D4C8]">
                                        <FiCheck
                                            aria-hidden="true"
                                            className="mt-1 size-4 shrink-0 text-brand-accent"
                                        />
                                        {line}
                                    </li>
                                ))}
                            </ul>

                            <div className="flex-[1_1_180px]">
                                {isCurrent ? (
                                    <p className="text-sm text-[#A8A39A]">
                                        {card.tier === "free"
                                            ? "What you're on now."
                                            : "What you're on now."}
                                    </p>
                                ) : card.tier === "free" ? (
                                    <p className="text-sm text-[#A8A39A]">
                                        Cancel your plan to drop to Free.
                                    </p>
                                ) : key ? (
                                    <form action={currentTier === "free" ? startCheckout : changePlan}>
                                        <input type="hidden" name="businessId" value={businessId} />
                                        <input type="hidden" name="plan" value={key} />
                                        <SubmitButton variant="primary"
                                            className="w-full"
                                            pendingLabel={currentTier === "free" ? "Redirecting…" : "Switching…"}
                                        >
                                            {currentPlan
                                                ? `Move to ${card.tier === "growth" ? "Growth" : "Pro"}`
                                                : trialEligible
                                                  ? "Start free trial"
                                                  : "Choose"}
                                        </SubmitButton>
                                    </form>
                                ) : null}
                            </div>
                        </section>
                    );
                })}
            </div>

            {/* The founding price is a thing you can lose by pressing a
                button, so it says so before the button. */}
            {currentPlan === "pro_founding_monthly" && (
                <Alert kind="warning" className="mt-4">
                    <AlertDescription>
                        Switching gives up your founding member price, and it can&apos;t be got
                        back.
                    </AlertDescription>
                </Alert>
            )}

            <p className="mt-4 text-sm leading-6 text-[#A8A39A]">
                Pro is {plans.pro_monthly.price} a month, or {plans.pro_yearly.price} a year,
                without the founding price. Growth is {plans.growth_yearly.price} a year.
                {/* How big the scheme is, not how much of it is
                    gone. This counted down as places were taken,
                    which told anybody reading it how many businesses
                    have signed up -- our number, not theirs. The
                    pricing page made the same change. */}
                {` The founding price is for the first ${foundingLimit} places.`}
            </p>
        </div>
    );
}
