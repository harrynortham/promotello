"use client";

import { useState, useTransition } from "react";

import { BIO_ACCENTS } from "@/lib/bio-sections";
import { normaliseHandle } from "@/lib/reserved-handles";
import { Field, StepHeading, TextInput } from "../setup-fields";
import { StepActions } from "../setup-frame";
import { chooseColour, chooseHandle } from "./handle-colour-actions";
import { recordSetupStep } from "./actions";

// Step 2 (mockups 173 and 181): the link and the colour on one
// screen. They were a step each; neither is a screenful on its own,
// and the handle arrives already filled in from the name, so most
// people are agreeing with two things rather than deciding them.
//
// Both are marked done when the screen is saved, which is what the
// old two steps did one at a time. Nothing about how either is
// stored changes.

export function LinkAndColourStep({
    businessId,
    handle,
    accent,
    onSaved,
    onColour,
    back,
}: {
    businessId: string;
    // Already made from the name by a trigger, and already a real
    // colour: lime until they say otherwise. So this screen starts
    // from what is true, not from blank.
    handle: string;
    accent: string | null;
    onSaved: () => void;
    // The page beside this one takes the colour as they tap it.
    onColour: (hex: string) => void;
    back: string;
}) {
    const [value, setValue] = useState(handle);
    const [colour, setColour] = useState(accent ?? BIO_ACCENTS[0].hex);
    const [problem, setProblem] = useState<string | null>(null);
    // What they typed that a link cannot hold. Saying nothing and
    // quietly dropping it reads as a broken keyboard.
    const [dropped, setDropped] = useState<string | null>(null);
    const [saving, startSaving] = useTransition();

    const unchanged = value === handle;

    function save() {
        setProblem(null);
        setDropped(null);

        startSaving(async () => {
            // The handle first: if it is taken there is nothing to
            // say about the colour yet.
            if (!unchanged) {
                const result = await chooseHandle(businessId, value);

                if (result.error) {
                    setProblem(result.error);
                    return;
                }
            } else {
                // Keeping the one we made still counts as choosing,
                // which is what marks the step done.
                const result = await chooseHandle(businessId, handle);

                if (result.error) {
                    setProblem(result.error);
                    return;
                }
            }

            const colourResult = await chooseColour(businessId, colour);

            if (colourResult?.error) {
                setProblem(colourResult.error);
                return;
            }

            await recordSetupStep(businessId, "handle", "step_completed").catch(() => undefined);
            await recordSetupStep(businessId, "colour", "step_completed").catch(() => undefined);

            onSaved();
        });
    }

    return (
        <div className="flex flex-col gap-6">
            <StepHeading
                title="Pick your link and your colour."
                blurb="Your link goes in your Instagram bio and behind every poster."
            />

            <Field
                label="Your link"
                hint="Hard to change once it's on a poster, so pick one you like."
                error={problem ?? dropped ?? undefined}
            >
                <span className="pl-3.5 text-[16px] text-[#8A857B]">promotello.com/@</span>

                <TextInput
                    id="handle"
                    value={value}
                    onChange={(event) => {
                        const typed = event.target.value;
                        const clean = normaliseHandle(typed);

                        setValue(clean);

                        // Said once it has happened, and left there.
                        // Clearing it on the next keystroke meant the
                        // space vanished and so did the reason.
                        const note = / /.test(typed)
                            ? "A link has no spaces. Use a hyphen instead."
                            : clean !== typed.toLowerCase().replace(/^@/, "")
                                ? "A link is letters, numbers and hyphens only."
                                : null;

                        if (note) setDropped(note);
                        else if (!clean) setDropped(null);
                    }}
                    className="px-0"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                />

                {/* Only for the one we made: anything they type has
                    not been looked up yet, and saying it is theirs
                    before asking would be a guess. */}
                {unchanged && !problem && (
                    <span className="flex items-center gap-1.5 whitespace-nowrap pr-3.5 text-[13px] font-semibold text-[#C8F53C]">
                        <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M5 12l5 5 9-10" />
                        </svg>
                        It&apos;s yours
                    </span>
                )}
            </Field>

            <div className="flex flex-col gap-2">
                <span id="colour-label" className="text-[14px] font-semibold">
                    Your colour
                </span>

                <div role="radiogroup" aria-labelledby="colour-label" className="flex flex-wrap gap-3">
                    {BIO_ACCENTS.map((option) => {
                        const on = option.hex === colour;

                        return (
                            <button
                                key={option.hex}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                aria-label={option.label}
                                onClick={() => {
                                    setColour(option.hex);
                                    onColour(option.hex);
                                }}
                                className="size-12 rounded-full border-[3px] border-[#151412]"
                                style={{
                                    background: option.hex,
                                    boxShadow: on ? "0 0 0 3px #F4F0E6" : "0 0 0 0 transparent",
                                }}
                            />
                        );
                    })}
                </div>
            </div>

            <StepActions label="Carry on" onNext={save} pending={saving} back={back} />
        </div>
    );
}
