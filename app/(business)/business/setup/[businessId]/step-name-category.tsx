"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { CategorySelect, OTHER_CATEGORY } from "@/components/category-select";
import { invalidProps } from "@/components/field-error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requiredText } from "@/lib/validation";
import { createClient } from "@/utils/supabase/client";
import { Field, StepHeading, TextInput } from "../setup-fields";
import { StepActions } from "../setup-frame";

// Step 1, for the business already being set up (H6).
//
// The flow's first screen lived only at /business/setup/new, which
// creates a business. Step 2's Back pointed there, so going back from
// step 2 opened a blank step 1 -- and filling it in made a second
// business. The QA account still has a "QA Duplicate Test" from
// exactly that.
//
// The same two questions, asked of the business in front of us, filled
// in with what it says now and saved with an update. /business/setup/new
// is no longer reachable from inside the flow: it is for a business that
// does not exist yet, which is "Add another place".

const schema = z
    .object({
        businessName: requiredText("The business name", { min: 2, max: 160 }),
        category: z.string().min(1, "Choose a category."),
        otherCategory: z.string().max(100, "Keep it under 100 characters.").optional(),
    })
    .refine(
        (values) =>
            values.category !== OTHER_CATEGORY || (values.otherCategory ?? "").trim().length >= 2,
        { path: ["otherCategory"], message: "Tell us in a few words what you do." },
    );

type Values = z.infer<typeof schema>;

export function NameAndCategoryStep({
    businessId,
    businessName,
    category,
    categoryId,
    onDraft,
    onSaved,
    back,
}: {
    businessId: string;
    businessName: string;
    // Their own words, which is what a business with no category of
    // ours has instead of one.
    category: string | null;
    categoryId: string | null;
    onDraft: (name: string) => void;
    onSaved: () => void;
    back: string;
}) {
    const [errorMessage, setErrorMessage] = useState("");

    const startingCategory = categoryId ?? (category ? OTHER_CATEGORY : "");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<Values>({
        resolver: zodResolver(schema),
        // Filled in with what the business says now, which is the whole
        // point of going back to this step.
        defaultValues: {
            businessName,
            category: startingCategory,
            otherCategory: categoryId ? "" : (category ?? ""),
        },
    });

    // The one answer that asks another question.
    const [chosenCategory, setChosenCategory] = useState(startingCategory);

    async function save(values: Values) {
        setErrorMessage("");

        const { error } = await createClient()
            .from("businesses")
            .update({
                name: values.businessName,
                // Their own words are kept as they are; the category
                // text only follows a category once there is one
                // (apply_category_choice()).
                ...(values.category === OTHER_CATEGORY
                    ? { category_id: null, category: (values.otherCategory ?? "").trim() }
                    : { category_id: values.category }),
            })
            .eq("id", businessId);

        if (error) {
            setErrorMessage("That didn't save. Try again in a moment.");
            return;
        }

        onSaved();
    }

    return (
        <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-6">
            <StepHeading
                title="What's it called?"
                blurb="The name above your page, and what kind of place it is."
            />

            {errorMessage && (
                <Alert kind="error">
                    <AlertTitle>That didn&apos;t save</AlertTitle>
                    <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
            )}

            <Field label="Business name" htmlFor="businessName" error={errors.businessName?.message}>
                <TextInput
                    id="businessName"
                    maxLength={160}
                    readOnly={isSubmitting}
                    {...register("businessName", {
                        onChange: (event) => onDraft(event.target.value),
                    })}
                    {...invalidProps("businessName-error", errors.businessName)}
                />
            </Field>

            <Field
                label="What kind of place"
                hint="It decides where you turn up when somebody is looking."
                error={errors.category?.message}
            >
                <div className="w-full px-3.5 py-2">
                    <CategorySelect
                        id="category"
                        name="category"
                        allowOther
                        registration={register("category", {
                            onChange: (event) => setChosenCategory(event.target.value),
                        })}
                        className="w-full bg-transparent text-[16px] text-[#F4F0E6]"
                    />
                </div>
            </Field>

            {chosenCategory === OTHER_CATEGORY && (
                <Field
                    label="Tell us in a few words"
                    hint="Your page says this until we add a category for you, which we do when we see one."
                    error={errors.otherCategory?.message}
                >
                    <TextInput
                        id="otherCategory"
                        maxLength={100}
                        placeholder="e.g. tattoo studio, car garage, nursery"
                        readOnly={isSubmitting}
                        {...register("otherCategory")}
                        {...invalidProps("otherCategory-error", errors.otherCategory)}
                    />
                </Field>
            )}

            <StepActions label="Next" pending={isSubmitting} back={back} />
        </form>
    );
}
