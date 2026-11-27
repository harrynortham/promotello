"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { pauseOffer, resumeOffer, runOfferAgain } from "./actions";
import { rowOutline } from "./offer-groups-view";

// The buttons on an offer that change it rather than open it.
//
// Each is a transition rather than a form, because the list re-reads
// itself after: pausing moves an offer out of Live and into its own
// state, and the tab counts above it change with it.

export function PauseButton({ offerId, paused }: { offerId: string; paused: boolean }) {
    const router = useRouter();
    const [busy, start] = useTransition();

    return (
        <Button
            type="button"
            variant="outline"
            disabled={busy}
            className="min-h-[46px] rounded-full border-2 border-brand-ink bg-transparent px-[18px] text-[15px] font-semibold text-brand-ink hover:bg-brand-ink/5"
            onClick={() =>
                start(async () => {
                    await (paused ? resumeOffer(offerId) : pauseOffer(offerId));
                    router.refresh();
                })
            }
        >
            {busy ? "…" : paused ? "Put it back up" : "Pause"}
        </Button>
    );
}

export function RunAgainButton({ offerId }: { offerId: string }) {
    const router = useRouter();
    const [busy, start] = useTransition();

    return (
        <Button
            type="button"
            variant="outline"
            disabled={busy}
            className={rowOutline}
            onClick={() =>
                start(async () => {
                    const result = await runOfferAgain(offerId);

                    // Straight into the copy, because the one thing
                    // nobody wants to run again unchanged is the end
                    // date.
                    if (result.offerId) router.push(`./offers/${result.offerId}/edit`);
                    else router.refresh();
                })
            }
        >
            {busy ? "Copying…" : "Run it again"}
        </Button>
    );
}
