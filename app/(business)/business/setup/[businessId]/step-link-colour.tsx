"use client";

import { useEffect, useState, useTransition } from "react";

import { BIO_ACCENTS } from "@/lib/bio-sections";
import { normaliseHandle } from "@/lib/reserved-handles";
import { Field, StepHeading, TextInput } from "../setup-fields";
import { StepActions } from "../setup-frame";
import { chooseColour, chooseHandle, handleAvailability } from "./handle-colour-actions";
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
    // Asked while they type, not after they press (M6). The only
    // feedback this screen had was "It's yours" on the handle we made;
    // anything typed got nothing until Carry on, and a taken one then
    // came back as a database message.
    //
    // The answer carries what it was an answer about, so "are we still
    // waiting" and "what did it say" are both read off it rather than
    // kept as state of their own. Typing fast used to risk the answer
    // to a handle three keystrokes ago landing on the one in front of
    // them; an answer that names its own question cannot do that.
    const [checked, setChecked] = useState<{ handle: string; note: string | null } | null>(null);

    const unchanged = value === handle;
    const answered = checked?.handle === value;
    const taken = answered ? checked!.note : null;
    const checking = Boolean(value) && !unchanged && !answered;

    useEffect(() => {
        if (!value || value === handle) return;

        let current = true;

        const timer = setTimeout(async () => {
            const result = await handleAvailability(businessId, value).catch(() => null);

            if (!current) return;

            setChecked({ handle: value, note: result && !result.free ? result.note : null });
        }, 400);

        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [businessId, value, handle]);

    function save() {
        // Already answered, and the answer was no. The save would
        // refuse it too; this keeps the message that is on screen
        // rather than replacing it with the same thing from further
        // away (M6).
        if (taken) return;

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
                htmlFor="handle"
                hint="Hard to change once it's on a poster, so pick one you like."
                error={problem ?? taken ?? dropped ?? undefined}
            >
                <span className="pl-3.5 text-[16px] text-[#8A857B]">promotello.com/@</span>

                <TextInput
                    id="handle"
                    value={value}
                    onChange={(event) => {
                        const typed = event.target.value;
                        const clean = normaliseHandle(typed);

                        setValue(clean);

                        // One message per rule, so it says what is
                        // actually wrong. A 60-character name used to
                        // report "A link has no spaces" -- the first
                        // branch of a chain, not the thing that
                        // happened -- and length had no message at all
                        // (M12).
                        //
                        // Checked longest-first, because a long name
                        // typed with spaces hits both and the length is
                        // the one they have to act on.
                        const note =
                            clean.length > 30
                                ? "A link is up to 30 characters. Shorten it a little."
                                : / /.test(typed)
                                    ? "A link has no spaces. Use a hyphen instead."
                                    : clean !== typed.toLowerCase().replace(/^@/, "")
                                        ? "A link is letters, numbers and hyphens only."
                                        : clean.length > 0 && clean.length < 3
                                            ? "A link is at least 3 characters."
                                            : null;

                        // Cleared the moment it stops being true. It
                        // used to clear only when the box was emptied,
                        // so "A link has no spaces" sat under a link
                        // with no spaces in it until they deleted the
                        // lot.
                        //
                        // What it was written to avoid still holds: the
                        // note for a character that was dropped is set
                        // on the keystroke that dropped it, and the
                        // next keystroke is what clears it -- which is
                        // right, because by then the box has moved on.
                        setDropped(note);
                    }}
                    className="px-0"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                />

                {/* Only for the one we made: anything they type has
                    not been looked up yet, and saying it is theirs
                    before asking would be a guess. */}
                {/* "It's yours" for the one we made, and for anything
                    typed that the check came back free on. Not while a
                    check is in flight: saying it is theirs before the
                    answer arrives is the guess this screen used to
                    avoid by saying nothing at all. */}
                {!problem && !taken && !dropped && !checking && value !== "" && (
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
