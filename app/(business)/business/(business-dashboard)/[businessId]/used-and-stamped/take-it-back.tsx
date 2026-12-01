"use client";

import { useState } from "react";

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
            <button
                type="button"
                onClick={() => setAsking(true)}
                className="mt-1 self-start rounded-full border-2 border-[#4A463F] px-3 py-1 text-[13px] font-semibold text-[#A8A39A]"
            >
                Take it back
            </button>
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

            <button
                type="submit"
                className="rounded-full bg-brand-paper px-3 py-1 text-[13px] font-semibold text-brand-ink"
            >
                Yes, take it back
            </button>

            <button
                type="button"
                onClick={() => setAsking(false)}
                className="rounded-full border-2 border-[#4A463F] px-3 py-1 text-[13px] font-semibold text-[#A8A39A]"
            >
                Keep it
            </button>

            <span className="sr-only">{what}</span>
        </form>
    );
}
