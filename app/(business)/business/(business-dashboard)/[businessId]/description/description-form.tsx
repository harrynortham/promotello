"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertFieldError, AlertTitle } from "@/components/ui/alert";
import { BackButton } from "@/components/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { invalidProps } from "@/components/field-error";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { savingProblem, tryToSave } from "@/lib/saving";
import { createClient } from "@/utils/supabase/client";

// Something is required, because this page exists to fill the step in.
// Emptying a description again is a thing the full profile page does.
const schema = z.object({
    description: z
        .string()
        .trim()
        .min(1, "Write a sentence or two about your business.")
        // 300, not 5000. The hint says "One or two sentences is
        // plenty" and the field allowed a short story -- the longest
        // description anybody has written is 168 characters, so this
        // takes nothing away and stops the two disagreeing (L8).
        .max(300, "The description can be up to 300 characters."),
});

type Values = z.input<typeof schema>;

export default function DescriptionForm({
    businessId,
    businessName,
    initialDescription,
    isFirstTime,
}: {
    businessId: string;
    businessName: string;
    initialDescription: string;
    isFirstTime: boolean;
}) {
    const router = useRouter();
    // Straight back to the overview, where the step ticks itself off.
    const back = `/business/${businessId}`;
    const [errorMessage, setErrorMessage] = useState("");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<Values>({
        resolver: zodResolver(schema),
        defaultValues: { description: initialDescription },
    });

    async function onSubmit(values: Values) {
        setErrorMessage("");

        const supabase = createClient();

        const saved = await tryToSave(() =>
            supabase.from("businesses").update({ description: values.description.trim() }).eq("id", businessId),
        );

        if (saved.error) {
            setErrorMessage(savingProblem(saved));
            return;
        }

        router.push(back);
        router.refresh();
    }

    return (
        <div className="text-brand-ink">
            <BackButton href={back} />

            <div className="mt-8">
                <h1 className="text-4xl font-semibold tracking-tight">
                    {isFirstTime ? "Describe your business" : "Your description"}
                </h1>

                <p className="mt-3 text-brand-ink/65">
                    This sits under {businessName}&apos;s name, on your page and wherever customers
                    browse. Two or three sentences is plenty.
                </p>
            </div>

            <Card className="mt-10 border-brand-ink/10">
                <CardContent className="p-4 sm:p-8">
                    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="description">Description</Label>

                            <Textarea
                                id="description"
                                rows={7}
                                maxLength={300}
                                autoFocus
                                placeholder="What you sell, what you're known for, and why someone should come in."
                                {...register("description")}
                                {...invalidProps("description-error", errors.description)}
                            />
                            <AlertFieldError id="description-error">{errors.description?.message}</AlertFieldError>
                        </div>

                        {errorMessage && (
                            <Alert kind="error">
                                <AlertTitle>Unable to save your description</AlertTitle>
                                <AlertDescription>{errorMessage}</AlertDescription>
                            </Alert>
                        )}

                        <Button variant="primary" type="submit" disabled={isSubmitting} size="lg" className="w-full">
                            {isSubmitting ? "Saving description…" : "Save description"}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
