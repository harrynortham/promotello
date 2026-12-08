"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { pauseOffer, resumeOffer, runOfferAgain } from "./actions";

// The buttons on an offer that change it rather than open it.
//
// Each is a transition rather than a form, because the list re-reads
// itself after: pausing moves an offer out of Live and into its own
// state, and the tab counts above it change with it.
//
// outline, not onInk: these sit on the offer's cream card. onInk is
// cream text on a transparent background, so "Pause" was cream on
// cream -- there, clickable, and invisible (M1).

export function PauseButton({ offerId, paused }: { offerId: string; paused: boolean }) {
    const router = useRouter();
    const [busy, start] = useTransition();

    return (
        <Button size="sm"
            type="button"
            variant="outline"
            disabled={busy}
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
            size="sm"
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
