"use client";

import { useState } from "react";

import { fillIn, whatIsWrongWith, MESSAGE_MAX, type Placeholder } from "@/lib/automation-message";
import { automationDetails, placeholdersFor, type AutomationKind } from "@/lib/automations";

// Writing the one line that is theirs (docs/restyle/mockups/70).
//
// The chips put a placeholder in rather than making somebody remember
// the spelling, the preview shows it with real values, and the check
// is the same one the server runs -- said here first so nobody loses
// what they typed to a redirect.
export function MessageField({
    kind,
    saved,
    sample,
}: {
    kind: AutomationKind;
    saved: string | null;
    // What this business's values actually are, for the preview.
    sample: Partial<Record<Placeholder, string>>;
}) {
    const ours = automationDetails[kind].defaultMessage;
    const [words, setWords] = useState(saved ?? ours);

    const allowed = placeholdersFor(kind);
    const wrong = words.trim() ? whatIsWrongWith(words, allowed) : null;
    const preview = fillIn(words.trim() || ours, sample);

    return (
        <div className="flex flex-col gap-2.5">
            <label htmlFor={`${kind}-message`} className="text-[15px] font-semibold">
                What it says
            </label>

            <textarea
                id={`${kind}-message`}
                name="message"
                rows={3}
                value={words}
                maxLength={MESSAGE_MAX}
                onChange={(event) => setWords(event.target.value)}
                aria-describedby={`${kind}-chips ${kind}-preview`}
                aria-invalid={wrong ? true : undefined}
                className="w-full rounded-[14px] border-2 border-[#4A463F] bg-brand-ink px-4 py-3 text-[15px] leading-[1.45] text-brand-paper"
            />

            <div id={`${kind}-chips`} className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-[#A8A39A]">Drop in:</span>

                {allowed.map((name) => (
                    <button
                        key={name}
                        type="button"
                        onClick={() => setWords((now) => `${now} {${name}}`.replace(/\s{2,}/g, " ").trim())}
                        className="min-h-11 rounded-full border-2 border-[#4A463F] px-3 text-[13px] font-semibold"
                    >
                        {`{${name}}`}
                    </button>
                ))}

                <button
                    type="button"
                    onClick={() => setWords(ours)}
                    className="min-h-11 rounded-full px-3 text-[13px] font-semibold underline underline-offset-4"
                >
                    Reset to our words
                </button>
            </div>

            {wrong ? (
                <p role="alert" className="text-[14px] leading-[1.45] text-[#FFD9D2]">
                    {wrong}
                </p>
            ) : (
                <p id={`${kind}-preview`} className="text-[14px] leading-[1.45] text-[#A8A39A]">
                    They will read: {preview}
                </p>
            )}

            <span className="text-[13px] text-[#A8A39A]">
                {words.trim().length} of {MESSAGE_MAX}
            </span>
        </div>
    );
}
