"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LocationFields, StreetPrivateField } from "@/components/location-fields";
import { hoursRowsFor, hoursSchema, type DayValues } from "@/lib/business-hours";
import { HoursFields } from "@/components/hours-fields";
import type { Control, UseFormRegister, UseFormSetValue } from "react-hook-form";
import type { HoursValues } from "@/lib/business-hours";
import { locationShape, requiredText, optionalText } from "@/lib/validation";
import { createClient } from "@/utils/supabase/client";
import { recordAddressSaved, recordSetupStep } from "./actions";
import { savingProblem, tryToSave } from "@/lib/saving";
import { Field, StepHeading, TextInput } from "../setup-fields";
import { StepActions } from "../setup-frame";
import { HoursPatterns } from "./step-where-when";

// Step 3 (mockups 174 and 182): the door and the hours, saved
// together.
//
// They were two halves of one step already -- the list has always
// counted "place" done only when both an address and hours exist --
// so this is the two halves on one screen rather than a new rule.
//
// Every field and every check the app had stays, address line 2
// included: the mockup leaves it out, and it is the difference
// between a flat above a shop and the shop. The hours still go in as
// the same seven rows.

function schemaFor() {
    return z
        .object({
            addressLine1: requiredText("The street address", { min: 2, max: 200 }),
            addressLine2: optionalText("Address line 2", 200),
            // Mobile trades and home businesses. The street is still
            // required and still saved; this decides whether their page
            // ever shows it (20270508090000).
            streetPrivate: z.boolean().optional(),
            ...locationShape,
            // The hours live in the same form as the address, so the
            // existing seven-day editor can be used as it is for
            // "Each day on its own" -- it knows about open and
            // closed, the labels a screen reader needs, and the
            // closing-after-opening rule.
            ...hoursSchema.shape,
        });
}

export function WhereAndWhenStep({
    businessId,
    location,
    days,
    onSaved,
    onDraft,
    back,
}: {
    businessId: string;
    location: {
        id: string;
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        region: string | null;
        postal_code: string | null;
        street_private: boolean | null;
    } | null;
    days: DayValues[];
    onSaved: () => void;
    onDraft: (where: { city: string; area: string }) => void;
    back: string;
}) {
    type Values = z.input<ReturnType<typeof schemaFor>>;

    const [problem, setProblem] = useState("");

    const {
        register,
        handleSubmit,
        control,
        setValue,
        watch,
        formState: { errors, isSubmitting, isSubmitted },
    } = useForm<Values>({
        resolver: zodResolver(schemaFor()),
        defaultValues: {
            addressLine1: location?.address_line_1 ?? "",
            addressLine2: location?.address_line_2 ?? "",
            city: location?.city ?? "",
            region: location?.region ?? "",
            postalCode: location?.postal_code ?? "",
            streetPrivate: location?.street_private ?? false,
            days,
        },
    });

    const week = watch("days");

    async function save(values: Values) {
        setProblem("");

        const supabase = createClient();

        const address = {
            address_line_1: values.addressLine1,
            address_line_2: values.addressLine2 || null,
            city: values.city,
            region: values.region || null,
            postal_code: values.postalCode,
            country_code: "GB",
            street_private: values.streetPrivate ?? false,
        };

        // The database files the location from the postcode and what they
        // typed, and refuses a postcode that isn't one.
        // Through tryToSave, the same as the step this replaces: a
        // save that never arrives is sent again rather than being
        // reported as a failure the person has to repeat by hand.
        // Dropping that was a regression, and the dropped-save test
        // is what found it.
        const saved = await tryToSave(() =>
            location
                ? supabase
                      .from("business_locations")
                      .update(address)
                      .eq("id", location.id)
                      .eq("business_id", businessId)
                : supabase
                      .from("business_locations")
                      .insert({ ...address, business_id: businessId, name: "Main location" }),
        );

        if (saved.error) {
            setProblem(savingProblem(saved));
            return;
        }

        // The hours in the same breath, because the step is not done
        // until both are there and a door with no opening time is
        // what we are trying not to publish.
        const hours = await tryToSave(() =>
            supabase.from("business_hours").upsert(hoursRowsFor(businessId, values.days), {
                onConflict: "business_id,day_of_week",
            }),
        );

        if (hours.error) {
            setProblem(savingProblem(hours));
            return;
        }

        // The funnel in admin is built on these, and dropping them
        // left it blind to everything after step 1. address_added is
        // its own column; the step itself records hours_added.
        await recordAddressSaved(businessId).catch(() => undefined);
        await recordSetupStep(businessId, "place", "step_completed").catch(() => undefined);

        onDraft({ city: values.city, area: values.region });
        onSaved();
    }

    return (
        <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-6">
            <StepHeading
                title="Where are you, and when?"
                blurb="So people can find the door, and find it open."
            />

            {/* Postcode first, because it is the field that fills the
                other two in: it says which council they are in, and the
                council is the city (docs/MULTI-CITY.md). */}
            <LocationFields
                tone="dark"
                defaults={{
                    city: location?.city,
                    area: location?.region,
                    postalCode: location?.postal_code,
                }}
                fields={{
                    city: register("city"),
                    region: register("region"),
                    postalCode: register("postalCode"),
                }}
                errors={errors}
                fill={(values) => {
                    for (const [field, value] of Object.entries(values)) {
                        setValue(field as "city" | "region", value, { shouldValidate: isSubmitted });
                    }
                }}
                street={
                    <>
                        <Field label="Address line 1" error={errors.addressLine1?.message}>
                            <TextInput
                                id="setup-address-1"
                                maxLength={200}
                                autoComplete="address-line1"
                                placeholder="12 Gloucester Road"
                                {...register("addressLine1")}
                            />
                        </Field>

                        <Field
                            label="Address line 2"
                            optional
                            error={errors.addressLine2?.message}
                        >
                            <TextInput
                                id="setup-address-2"
                                maxLength={200}
                                autoComplete="address-line2"
                                {...register("addressLine2")}
                            />
                        </Field>

                        <StreetPrivateField
                            tone="dark"
                            defaultChecked={location?.street_private ?? false}
                            field={register("streetPrivate")}
                        />
                    </>
                }
            />

            <HoursPatterns
                days={week}
                onDays={(next) => setValue("days", next, { shouldValidate: isSubmitted })}
                each={
                    // The seven-day editor is typed against a form of
                    // exactly {days}; this screen's form is that plus
                    // the address (mockups 174 and 182). Making it
                    // generic reaches into react-hook-form's own
                    // types and spreads further than it earns, so the
                    // narrowing happens here, where the form it is
                    // handed provably has days on it.
                    <HoursFields
                        control={control as unknown as Control<HoursValues>}
                        register={register as unknown as UseFormRegister<HoursValues>}
                        setValue={setValue as unknown as UseFormSetValue<HoursValues>}
                        errors={errors.days}
                        revalidate={isSubmitted}
                    />
                }
            />

            {problem && (
                <Alert kind="error">
                    <AlertTitle>Unable to save where you are</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <StepActions label="Carry on" pending={isSubmitting} back={back} />
        </form>
    );
}
