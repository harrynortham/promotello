"use client";

import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    hoursRowsFor,
    hoursSchema,
    hoursSummary,
    type DayValues,
} from "@/lib/business-hours";
import { createClient } from "@/utils/supabase/client";
import { recordSetupStep } from "./actions";
import { savingProblem, tryToSave } from "@/lib/saving";
import { StepHeading } from "../setup-fields";
import { StepActions } from "../setup-frame";
import { SetupHours } from "../setup-hours";

// Step 4 (mockups 192 and 193): when the door is open.
//
// These were the second half of step 3 until the flow became six
// steps. Nothing about the hours themselves changed: the same seven
// rows, the same three ways to fill a week in, and the same rule that
// a closing time cannot come before an opening one.

export function OpeningHoursStep({
    businessId,
    days,
    onSaved,
    onDraft,
    back,
}: {
    businessId: string;
    days: DayValues[];
    onSaved: () => void;
    onDraft: (hours: string) => void;
    back: string;
}) {
    type Values = z.input<typeof hoursSchema>;

    const [problem, setProblem] = useState("");

    const {
        register,
        handleSubmit,
        control,
        setValue,
        watch,
        formState: { errors, isSubmitting, isSubmitted },
    } = useForm<Values>({
        resolver: zodResolver(hoursSchema),
        defaultValues: { days },
    });

    const week = watch("days");

    // The hours themselves on the card beside this, as the week is
    // filled in. Not whether the door is open at this moment: that
    // read as "Closed today" beside the hours somebody had just typed.
    const hoursLine = hoursSummary(week as DayValues[]);

    // onDraft is a new function every render, so it is held in a ref
    // rather than listed as a dependency, which would loop.
    const tell = useRef(onDraft);
    tell.current = onDraft;

    useEffect(() => {
        tell.current(hoursLine);
    }, [hoursLine]);

    async function save(values: Values) {
        setProblem("");

        const supabase = createClient();

        // Through tryToSave, like the address before it: a save that
        // never arrives is sent again rather than handed back as a
        // failure to repeat by hand.
        const hours = await tryToSave(() =>
            supabase.from("business_hours").upsert(hoursRowsFor(businessId, values.days), {
                onConflict: "business_id,day_of_week",
            }),
        );

        if (hours.error) {
            setProblem(savingProblem(hours));
            return;
        }

        // The funnel in admin counts this one as hours_added.
        await recordSetupStep(businessId, "hours", "step_completed").catch(() => undefined);

        onDraft(hoursLine);
        onSaved();
    }

    return (
        <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-6">
            <StepHeading
                title="When are you open?"
                blurb="So nobody turns up to a locked door."
            />

            <SetupHours
                days={week as DayValues[]}
                onDays={(next) => setValue("days", next, { shouldValidate: isSubmitted })}
                errors={errors.days as React.ComponentProps<typeof SetupHours>["errors"]}
                revalidate={isSubmitted}
            />

            {problem && (
                <Alert kind="error">
                    <AlertTitle>Unable to save your opening hours</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <StepActions label="Carry on" pending={isSubmitting} back={back} />
        </form>
    );
}
