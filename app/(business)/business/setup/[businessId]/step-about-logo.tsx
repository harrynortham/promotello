"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { createClient } from "@/utils/supabase/client";
import { recordSetupStep } from "./actions";
import { Field, StepHeading } from "../setup-fields";
import { StepActions } from "../setup-frame";
import { initialsOf } from "../setup-preview";
import { Button } from "@/components/ui/button";

// Step 5 (mockups 175 and 183): the words and the logo on one
// screen.
//
// They were a step each, and the logo one could already be skipped:
// a page with no logo has a real answer, the initials, which is why
// the queue has never waited for it. So the two sit together and the
// screen is done when the words are in, logo or no logo.

const schema = z.object({
    description: z
        .string()
        .trim()
        .min(1, "Write a sentence or two about your place.")
        // 300, not 5000. The hint says "One or two sentences is
        // plenty" and the field allowed a short story -- the longest
        // description anybody has written is 168 characters, so this
        // takes nothing away and stops the two disagreeing (L8).
        .max(300, "The description can be up to 300 characters."),
});

export function AboutAndLogoStep({
    businessId,
    businessName,
    description,
    logoUrl,
    onSaved,
    onDraft,
    onPickLogo,
    ours,
    back,
}: {
    businessId: string;
    businessName: string;
    description: string | null;
    logoUrl: string | null;
    onSaved: () => void;
    onDraft: (description: string) => void;
    // The picker itself is the existing one, which knows about
    // cropping, size limits and the storage bucket. This screen only
    // says where the button is.
    onPickLogo: () => void;
    // A page we wrote before they claimed it. The words in the box
    // are ours, so the screen says so rather than letting them read
    // as something they wrote and forgot.
    ours: boolean;
    back: string;
}) {
    const [problem, setProblem] = useState("");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<z.input<typeof schema>>({
        resolver: zodResolver(schema),
        defaultValues: { description: description ?? "" },
    });

    async function save(values: z.input<typeof schema>) {
        setProblem("");

        const saved = await createClient()
            .from("businesses")
            .update({ description: values.description.trim() })
            .eq("id", businessId);

        if (saved.error) {
            setProblem(saved.error.message);
            return;
        }

        await recordSetupStep(businessId, "description", "step_completed").catch(
            () => undefined,
        );

        onDraft(values.description.trim());
        onSaved();
    }

    return (
        <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-6">
            <StepHeading
                title="Say what you're known for."
                blurb="A line or two in your own words. You can polish it later."
            />

            {ours && description?.trim() && (
                <p className="m-0 rounded-[14px] bg-[#24221F] px-4 py-3 text-[15px] leading-[1.5] text-[#D9D4C8]">
                    We wrote this from the outside, so read it over — it&apos;s yours to
                    change, and customers see it as it is here.
                </p>
            )}

            <Field
                label="About your place"
                hint="One or two sentences is plenty."
                error={errors.description?.message}
            >
                <textarea
                    id="setup-description"
                    rows={4}
                    maxLength={300}
                    placeholder="Proper coffee, warm pastries and a table by the window."
                    className="min-h-[52px] w-full resize-y border-0 bg-transparent px-3.5 py-3 text-[16px] font-medium text-[#F4F0E6] outline-none placeholder:text-[#8A857B]"
                    {...register("description", {
                        // The card beside this takes the words as they
                        // are typed, which is the point of putting it
                        // there: waiting for a save shows them nothing.
                        onChange: (event) => onDraft(event.target.value),
                    })}
                />
            </Field>

            <div className="flex flex-col gap-2">
                <span className="text-[14px] font-semibold">Your logo</span>

                <div className="flex items-center gap-4">
                    {logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={logoUrl}
                            alt=""
                            className="size-16 rounded-full object-cover"
                        />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="flex size-16 items-center justify-center rounded-full bg-[#F4F0E6] font-heading text-[20px] font-extrabold text-[#151412]"
                        >
                            {initialsOf(businessName)}
                        </span>
                    )}

                    <Button variant="onInk" size="sm" type="button"
                        onClick={onPickLogo}>
                        {logoUrl ? "Change logo" : "Add a logo"}
                    </Button>
                </div>

                <span className="text-[14px] text-[#A8A39A]">
                    Square works best. No logo to hand? We&apos;ll use your initials.
                </span>
            </div>

            {problem && (
                <Alert kind="error">
                    <AlertTitle>Unable to save what you wrote</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <StepActions label="Carry on" pending={isSubmitting} back={back} />
        </form>
    );
}
