"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FiCheck } from "react-icons/fi";

import {
    dismissSetupDone,
    hideSetupChecklist,
    markBioLinkCopied,
    showSetupChecklist,
} from "@/app/(business)/business/(business-dashboard)/[businessId]/checklist-actions";
import { cn } from "@/lib/utils";
import type { SetupStep, SetupStepId } from "@/lib/setup-steps";

// The setup checklist at the top of Today
// (docs/restyle/mockups/91 to 93): one cream card, eight steps, and
// progress drawn as stamps rather than a bar — the same stamps the
// product puts on a customer's card, which is the one picture every
// shop here already understands.
//
// The steps and their words are lib/setup-steps.ts. This draws them.
// Today used to build its own list of eleven with its own wording; the
// two had drifted apart, and there is one source now.

const PILL =
    "inline-flex min-h-[46px] shrink-0 items-center justify-center rounded-full px-[18px] text-[15px] font-semibold transition-colors";

export type ChecklistStep = SetupStep & {
    // Where the button goes, and what it says on it.
    href: string;
    action: string;
    // A row on a card has one line to play with, so the longer blurb
    // the walkthrough shows is cut down here. Only where it needs to
    // be: most are already short enough.
    short?: string;
    // Shown under the title in place of the blurb once it is done —
    // their handle, their colour — so a finished row says what the
    // answer was rather than repeating the question.
    answer?: string;
};

function Stamp({ done }: { done: boolean }) {
    return (
        <span
            className={cn(
                "flex size-[30px] items-center justify-center rounded-full border-[3px] border-brand-ink",
                done ? "bg-brand-ink" : "border-dashed bg-transparent",
            )}
        >
            {done && <FiCheck aria-hidden="true" className="size-3.5 stroke-[4] text-brand-accent" />}
        </span>
    );
}

function Row({
    step,
    position,
    next,
    businessId,
}: {
    step: ChecklistStep;
    position: number;
    next: boolean;
    businessId: string;
}) {
    const router = useRouter();
    const [copying, startCopying] = useTransition();
    const [copied, setCopied] = useState(false);

    // The one step nothing can check. Copying the link is the answer,
    // so the press has to do both: put it on the clipboard and say so.
    const isCopy = step.id === "bio_link";

    function copy() {
        startCopying(async () => {
            try {
                await navigator.clipboard.writeText(step.href);
                setCopied(true);
            } catch {
                // No clipboard — a locked-down browser, or no permission.
                // The link is on the page either way, and the tick is
                // about having been given it.
            }

            await markBioLinkCopied(businessId);
            router.refresh();
        });
    }

    return (
        <li
            className={cn(
                "flex min-h-14 flex-wrap items-center gap-3 sm:flex-nowrap",
                next
                    ? "-mx-3 my-1 rounded-2xl bg-brand-accent px-3 py-2.5"
                    : "border-t border-[#CFC8B8] py-2.5",
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                    step.done
                        ? "bg-brand-ink"
                        : "border-[3px] border-dashed border-brand-ink",
                )}
            >
                {step.done ? (
                    <FiCheck aria-hidden="true" className="size-3.5 stroke-[4] text-brand-accent" />
                ) : (
                    position
                )}
            </span>

            <span className="flex min-w-0 flex-1 basis-[150px] flex-col">
                <span
                    className={cn(
                        "text-base font-semibold",
                        step.done && "text-[#4F4A42] line-through",
                    )}
                >
                    {step.title}
                </span>
                <span className="text-[13px] text-[#4F4A42]">
                    {step.done && step.answer ? step.answer : step.short ?? step.blurb}
                </span>
            </span>

            {step.done ? (
                <span className="text-[13px] font-semibold">Done</span>
            ) : isCopy ? (
                <button
                    type="button"
                    onClick={copy}
                    disabled={copying}
                    // Filled only when it is the next thing to do, like
                    // every other row: two filled buttons on one card
                    // is two next things.
                    className={cn(
                        PILL,
                        next
                            ? "border-0 bg-brand-ink text-brand-paper"
                            : "border-2 border-brand-ink text-brand-ink hover:bg-brand-ink/5",
                    )}
                >
                    {copied ? "Copied" : copying ? "Copying…" : step.action}
                </button>
            ) : (
                <Link
                    href={step.href}
                    className={cn(
                        PILL,
                        next
                            ? "bg-brand-ink text-brand-paper"
                            : "border-2 border-brand-ink text-brand-ink hover:bg-brand-ink/5",
                    )}
                >
                    {step.action}
                </Link>
            )}
        </li>
    );
}

export function BusinessOnboardingChecklist({
    businessId,
    steps,
}: {
    businessId: string;
    steps: ChecklistStep[];
}) {
    const router = useRouter();
    const [hiding, startHiding] = useTransition();

    const done = steps.filter((step) => step.done).length;
    const left = steps.length - done;
    const next = steps.find((step) => !step.done) ?? null;

    return (
        <section
            aria-labelledby="setup-checklist"
            className="flex flex-col gap-4 rounded-[26px] bg-brand-paper px-[30px] py-7 text-brand-ink"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1.5">
                    <h2
                        id="setup-checklist"
                        className="font-heading text-[34px] font-extrabold leading-[0.98] tracking-tight"
                    >
                        {done} down, {left} to go.
                    </h2>
                    <span className="text-[15px]">
                        Your page is already live. These make it worth visiting.
                    </span>
                </div>

                <button
                    type="button"
                    disabled={hiding}
                    onClick={() =>
                        startHiding(async () => {
                            await hideSetupChecklist(businessId);
                            router.refresh();
                        })
                    }
                    className="min-h-11 text-sm font-semibold underline"
                >
                    Hide for now
                </button>
            </div>

            <div
                role="img"
                aria-label={`${done} of ${steps.length} done`}
                className="flex flex-wrap gap-2"
            >
                {steps.map((step) => (
                    <Stamp key={step.id} done={step.done} />
                ))}
            </div>

            <ul className="flex flex-col">
                {steps.map((step, index) => (
                    <Row
                        key={step.id}
                        step={step}
                        position={index + 1}
                        next={next?.id === step.id}
                        businessId={businessId}
                    />
                ))}
            </ul>
        </section>
    );
}

// Shown the once, when the last step goes in
// (docs/restyle/mockups/92). After "Got it" Today is the ordinary
// page, and this never appears again.
export function SetupDoneCard({
    businessId,
    total,
}: {
    businessId: string;
    total: number;
}) {
    const router = useRouter();
    const [dismissing, startDismissing] = useTransition();

    return (
        <section
            aria-labelledby="setup-done"
            className="flex flex-col gap-4 rounded-[26px] bg-brand-accent px-[30px] py-7 text-brand-ink"
        >
            <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold uppercase tracking-[0.18em]">
                    All {total} done
                </span>
                <h2
                    id="setup-done"
                    className="font-heading text-[34px] font-extrabold leading-[0.98] tracking-tight"
                >
                    You&apos;re set. Now let the street find you.
                </h2>
                <span className="text-[15px]">
                    This card goes away tomorrow. Today takes over from here.
                </span>
            </div>

            <div>
                <button
                    type="button"
                    disabled={dismissing}
                    onClick={() =>
                        startDismissing(async () => {
                            await dismissSetupDone(businessId);
                            router.refresh();
                        })
                    }
                    className={cn(PILL, "border-0 bg-brand-ink text-brand-paper")}
                >
                    Got it
                </button>
            </div>
        </section>
    );
}

// What is left of the card once it is hidden: one line, so it can be
// brought back without hunting for it.
export function FinishSettingUpLink({
    businessId,
    left,
}: {
    businessId: string;
    left: number;
}) {
    const router = useRouter();
    const [showing, startShowing] = useTransition();

    return (
        <button
            type="button"
            disabled={showing}
            onClick={() =>
                startShowing(async () => {
                    await showSetupChecklist(businessId);
                    router.refresh();
                })
            }
            className="min-h-11 text-sm font-semibold text-brand-paper underline"
        >
            Finish setting up — {left} to go
        </button>
    );
}

export type { SetupStepId };
