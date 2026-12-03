"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LocationFields } from "@/components/location-fields";
import { hoursRowsFor, type DayValues } from "@/lib/business-hours";
import { locationShape, postcodeInCity, requiredText, optionalText } from "@/lib/validation";
import type { CityOption } from "@/lib/locations";
import { createClient } from "@/utils/supabase/client";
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

function schemaFor(cities: CityOption[]) {
    return z
        .object({
            addressLine1: requiredText("The street address", { min: 2, max: 200 }),
            addressLine2: optionalText("Address line 2", 200),
            ...locationShape,
        })
        .superRefine(postcodeInCity(cities));
}

export function WhereAndWhenStep({
    businessId,
    cities,
    location,
    days,
    onSaved,
    onDraft,
    back,
}: {
    businessId: string;
    cities: CityOption[];
    location: {
        id: string;
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        region: string | null;
        postal_code: string | null;
    } | null;
    days: DayValues[];
    onSaved: () => void;
    onDraft: (where: { city: string; area: string }) => void;
    back: string;
}) {
    type Values = z.input<ReturnType<typeof schemaFor>>;

    const [week, setWeek] = useState<DayValues[]>(days);
    const [problem, setProblem] = useState("");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<Values>({
        resolver: zodResolver(schemaFor(cities)),
        defaultValues: {
            addressLine1: location?.address_line_1 ?? "",
            addressLine2: location?.address_line_2 ?? "",
            city: location?.city ?? cities[0]?.name ?? "",
            region: location?.region ?? "",
            postalCode: location?.postal_code ?? "",
        },
    });

    async function save(values: Values) {
        setProblem("");

        const supabase = createClient();

        const address = {
            address_line_1: values.addressLine1,
            address_line_2: values.addressLine2 || null,
            city: values.city,
            region: values.region,
            postal_code: values.postalCode,
            country_code: "GB",
        };

        // The database resolves the names to a city and an area, and
        // refuses a postcode that isn't in the city.
        const saved = location
            ? await supabase
                  .from("business_locations")
                  .update(address)
                  .eq("id", location.id)
                  .eq("business_id", businessId)
            : await supabase
                  .from("business_locations")
                  .insert({ ...address, business_id: businessId, name: "Main location" });

        if (saved.error) {
            setProblem(saved.error.message);
            return;
        }

        // The hours in the same breath, because the step is not done
        // until both are there and a door with no opening time is
        // what we are trying not to publish.
        const hours = await supabase
            .from("business_hours")
            .upsert(hoursRowsFor(businessId, week), { onConflict: "business_id,day_of_week" });

        if (hours.error) {
            setProblem(hours.error.message);
            return;
        }

        onDraft({ city: values.city, area: values.region });
        onSaved();
    }

    return (
        <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-6">
            <StepHeading
                title="Where are you, and when?"
                blurb="So people can find the door, and find it open."
            />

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

            <LocationFields
                tone="dark"
                cities={cities}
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
            />

            <HoursPatterns days={week} onDays={setWeek} />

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
