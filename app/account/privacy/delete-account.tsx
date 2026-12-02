"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteAccount, type DeletionOutcome } from "./actions";

const SHOWN = 3;

export function DeleteAccount({ outcomes }: { outcomes: DeletionOutcome[] }) {
    const [state, formAction, pending] = useActionState(deleteAccount, null);
    const blockers = outcomes.filter((item) => item.outcome !== "delete");
    const [showAll, setShowAll] = useState(false);
    const deleted = outcomes.filter((item) => item.outcome === "delete");

    return (
        <div className="flex flex-col gap-4">
            <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-[1.45] text-[#151412]">
                {[
                    "Your details, vouchers, stamp cards, follows and notifications go straight away.",
                    "Unused vouchers stop working and can\u2019t be brought back.",
                    "You leave the team of any place you help run.",
                ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                        {/* Mockup 138 marks these with an 8px ink dot, and
                            the words take the card's own colour -- they were
                            muted, which is the lightest thing on a card about
                            losing your vouchers. */}
                        <span
                            aria-hidden="true"
                            className="mt-[7px] size-2 shrink-0 rounded-full bg-[#151412]"
                        />

                        <span>{line}</span>
                    </li>
                ))}
            </ul>

            {blockers.length > 0 && (
                <Alert kind="warning" mark={false}>
                    <AlertTitle>
                        First, sort out {blockers.length}{" "}
                        {blockers.length === 1 ? "business" : "businesses"}.
                    </AlertTitle>

                    <AlertDescription>
                        Each one has a paid plan and you are its owner. Cancel the plan or
                        hand the business to someone else, then come back.
                    </AlertDescription>

                    {/* Mockup 138: a row per place, its name against what
                        can be done about it, divided by a hairline in the
                        panel's own ink. It was a paragraph each, with the
                        place's name and the words run together. */}
                    <ul className="m-0 mt-1 flex list-none flex-col p-0">
                        {blockers.slice(0, showAll ? undefined : SHOWN).map((item) => (
                            <li
                                key={item.business_id}
                                className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#151412]/25 py-1"
                            >
                                <span className="text-[15px] font-semibold">
                                    {item.business_name}
                                </span>

                                <span className="flex gap-4 text-[14px] font-semibold">
                                    {item.outcome === "cancel_subscription" && (
                                        <Link
                                            className="underline underline-offset-4"
                                            href={`/business/${item.business_id}/billing`}
                                        >
                                            Cancel its plan
                                        </Link>
                                    )}

                                    <Link
                                        className="underline underline-offset-4"
                                        href={`/business/${item.business_id}/team`}
                                    >
                                        Hand it over
                                    </Link>
                                </span>
                            </li>
                        ))}
                    </ul>

                    {blockers.length > SHOWN && !showAll && (
                        <button
                            type="button"
                            onClick={() => setShowAll(true)}
                            className="min-h-11 self-start text-[14px] font-semibold underline underline-offset-4"
                        >
                            Show all {blockers.length}
                        </button>
                    )}
                </Alert>
            )}

            {deleted.length > 0 && (
                <p className="rounded-xl bg-destructive/5 p-4 text-sm leading-6">
                    These businesses only you run will be closed: their pages come
                    down, nobody new can join their stamp cards, and the stamps
                    and vouchers their customers hold stay intact.{" "}
                    <strong>{deleted.map((item) => item.business_name).join(", ")}</strong>.
                </p>
            )}

            <form action={formAction} className="flex flex-col gap-3">
                <div
                    className={cn(
                        "flex flex-wrap items-end gap-3",
                        blockers.length > 0 && "opacity-45",
                    )}
                >
                    <div className="flex min-w-0 flex-[0_1_260px] flex-col gap-1.5">
                        <Label htmlFor="confirm-delete" className="text-[14px] font-semibold">
                            Type DELETE to confirm
                        </Label>

                        <Input
                            id="confirm-delete"
                            name="confirm"
                            autoComplete="off"
                            disabled={blockers.length > 0 || pending}
                            className="min-h-[52px] rounded-[14px] border-2 border-[#151412] bg-white px-4 text-[16px]"
                        />
                    </div>

                    <Button
                        size="lg"
                        type="submit"
                        disabled={blockers.length > 0 || pending}
                        className="min-h-[52px] rounded-full bg-[#FF6B4A] px-6 font-heading text-[16px] font-extrabold text-[#151412] hover:bg-[#FF6B4A]/90"
                    >
                        {pending ? "Deleting…" : "Delete my account"}
                    </Button>
                </div>

                {blockers.length > 0 && (
                    <p className="m-0 text-[14px] leading-[1.5] text-[#4F4A42]">
                        The delete button wakes up once the businesses above are sorted.
                    </p>
                )}

                {state?.error && (
                    <p role="alert" className="m-0 text-[14px] text-[#FF6B4A]">
                        {state.error}
                    </p>
                )}
            </form>
        </div>
    );
}
