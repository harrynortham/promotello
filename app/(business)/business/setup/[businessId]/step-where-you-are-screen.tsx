"use client";

import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LocationFields, StreetPrivateField } from "@/components/location-fields";
import { locationShape, requiredText, optionalText } from "@/lib/validation";
import { createClient } from "@/utils/supabase/client";
import { recordAddressSaved, recordSetupStep } from "./actions";
import { savingProblem, tryToSave } from "@/lib/saving";
import { Field, StepHeading, TextInput } from "../setup-fields";
import { StepActions } from "../setup-frame";

// Step 3 (mockups 174 and 182): where the door is.
//
// The hours used to share this screen and are step 4 of their own now
// (192 and 193). Nothing about the address changed in the move --
// docs/UK-WIDE-PLAN.md's postcode lookup fills the town and the area,
// and the street is still saved whether or not it is published.
//
// Every field and every check the app had stays, address line 2
// included: the mockup leaves it out, and it is the difference
// between a flat above a shop and the shop.

function schemaFor() {
    return z.object({
        addressLine1: requiredText("The street address", { min: 2, max: 200 }),
        addressLine2: optionalText("Address line 2", 200),
        // Mobile trades and home businesses. The street is still
        // required and still saved; this decides whether their page
        // ever shows it (20270508090000).
        streetPrivate: z.boolean().optional(),
        ...locationShape,
    });
}

export function WhereYouAreStep({
    businessId,
    businessName,
    location,
    onSaved,
    onDraft,
    back,
}: {
    businessId: string;
    // Only to notice somebody typing it in the town field.
    businessName: string;
    location: {
        id: string;
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        region: string | null;
        postal_code: string | null;
        street_private: boolean | null;
    } | null;
    onSaved: () => void;
    onDraft: (where: { city: string; area: string; street: string }) => void;
    back: string;
}) {
    type Values = z.input<ReturnType<typeof schemaFor>>;

    const [problem, setProblem] = useState("");

    const {
        register,
        handleSubmit,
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
        },
    });

    const city = watch("city");
    const area = watch("region");
    const street = watch("addressLine1");

    // The card says it fills in as you go, so it hears the answers as
    // they are typed rather than when the step is saved.
    //
    // onDraft is a new function every render, so it is held in a ref
    // rather than listed as a dependency, which would loop.
    const tell = useRef(onDraft);
    tell.current = onDraft;

    useEffect(() => {
        tell.current({ city: city ?? "", area: area ?? "", street: street ?? "" });
    }, [city, area, street]);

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
        // Through tryToSave: a save that never arrives is sent again
        // rather than being reported as a failure the person has to
        // repeat by hand. Dropping that was a regression once, and the
        // dropped-save test is what found it.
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

        // The funnel in admin is built on these. address_added is its
        // own column; the step records its own completion.
        await recordAddressSaved(businessId).catch(() => undefined);
        await recordSetupStep(businessId, "place", "step_completed").catch(() => undefined);

        onDraft({ city: values.city, area: values.region ?? "", street: values.addressLine1 });
        onSaved();
    }

    return (
        <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-6">
            <StepHeading title="Where are you?" blurb="So people can find the door." />

            {/* Postcode first, because it is what decides where this
                ends up filed: it says which council they are in, and a
                sorted name plus a council is what files a business
                (docs/UK-WIDE-SORTING.md). It fills nothing in -- the
                town and the area are theirs to type. */}
            <LocationFields
                businessName={businessName}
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
