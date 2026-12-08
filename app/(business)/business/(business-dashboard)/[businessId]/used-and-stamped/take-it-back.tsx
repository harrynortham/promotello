"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

import { takeItBack } from "./actions";

// One press to open it, one to mean it. A scan taken back by
// accident is the same mistake again, the other way round.
export function TakeItBack({
    businessId,
    kind,
    id,
    who,
    what,
}: {
    businessId: string;
    kind: string;
    id: string;
    who: string;
    what: string;
}) {
    const [asking, setAsking] = useState(false);

    if (!asking) {
        return (
            <Button
                type="button"
                variant="quietOnInk"
                size="sm"
                className="mt-1 self-start"
                onClick={() => setAsking(true)}
            >
                Take it back
            </Button>
        );
    }

    return (
        <form action={takeItBack} className="mt-1 flex flex-wrap items-center gap-2">
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={id} />

            <span className="text-[13px] text-[#A8A39A]">
                Take back {who}&apos;s {kind === "offer" ? "offer" : "stamp"}?
            </span>

            <Button type="submit" variant="paper" size="sm">
                Yes, take it back
            </Button>

            <Button type="button" variant="quietOnInk" size="sm" onClick={() => setAsking(false)}>
                Keep it
            </Button>

            <span className="sr-only">{what}</span>
        </form>
    );
}
