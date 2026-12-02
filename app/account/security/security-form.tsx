"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FiLock, FiMail } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, invalidProps } from "@/components/field-error";
import { email as emailField } from "@/lib/validation";
import { createClient } from "@/utils/supabase/client";

const providerNames: Record<string, string> = { google: "Google", apple: "Apple" };

const emailSchema = z.object({
    newEmail: emailField.transform((value) => value.toLowerCase()),
});

type EmailValues = z.infer<typeof emailSchema>;

type SecurityFormProps = {
    email: string;
    pendingEmail: string;
    // e.g. ["google"]
    socialProviders: string[];
};

type Feedback = {
    type: "success" | "error";
    message: string;
} | null;

function FormFeedback({ feedback }: { feedback: Feedback }) {
    if (!feedback) return null;

    return (
        <Alert kind={feedback.type === "error" ? "error" : "success"}>
            <AlertTitle>
                {feedback.type === "error"
                    ? "We couldn’t complete that change"
                    : "Update received"}
            </AlertTitle>

            <AlertDescription>
                {feedback.message}
            </AlertDescription>
        </Alert>
    );
}

export default function SecurityForm({
    email,
    pendingEmail,
    socialProviders,
}: SecurityFormProps) {
    const router = useRouter();
    const signInWith = socialProviders.map((provider) => providerNames[provider] ?? provider).join(" and ");

    const [emailFeedback, setEmailFeedback] = useState<Feedback>(null);

    const emailForm = useForm<EmailValues>({
        resolver: zodResolver(emailSchema),
        defaultValues: { newEmail: "" },
    });

    const emailErrors = emailForm.formState.errors;
    const isBusy = emailForm.formState.isSubmitting;

    async function changeEmail(values: EmailValues) {
        if (isBusy) return;

        setEmailFeedback(null);

        try {
            // Nobody has a password to re-enter: a change is confirmed from
            // both addresses, which is the check.
            const supabase = createClient();

            if (values.newEmail === email.toLowerCase()) {
                throw new Error(
                    "Enter a different email address from your current one.",
                );
            }

            const { data, error } = await supabase.auth.updateUser(
                { email: values.newEmail },
                {
                    emailRedirectTo:
                        `${window.location.origin}/auth/callback` +
                        "?next=/account",
                },
            );

            if (error) throw error;

            emailForm.reset();

            const changedImmediately =
                data.user?.email?.toLowerCase() === values.newEmail;

            setEmailFeedback({
                type: "success",
                message: changedImmediately
                    ? "Your login email has been updated."
                    : "Check your inboxes and follow the email-change confirmation instructions. Your current login email remains in use until the change is completed.",
            });

            router.refresh();
        } catch (error) {
            setEmailFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Please try again.",
            });
        }
    }

    return (
        <section className="flex flex-col gap-[18px]">


            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>
                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">How you sign in</CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        {socialProviders.length
                            ? `You sign in with ${signInWith}, or with a code we email you.`
                            : "We email you a six-digit code each time. No password to remember, or to lose."}
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <div className="mb-[18px] flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#F4F0E6] px-4 py-3.5">
                        <span className="flex flex-col">
                            <span className="text-[13px] text-[#4F4A42]">Your sign-in email</span>

                            <span className="break-all text-[16px] font-semibold">{email}</span>
                        </span>

                        {!pendingEmail && (
                            <span className="shrink-0 rounded-md border-2 border-[#151412] px-2 py-[3px] text-[12px] font-semibold uppercase tracking-[1px]">
                                Confirmed
                            </span>
                        )}
                    </div>

                    {pendingEmail && (
                        <Alert kind="info" className="mb-6">
                            <AlertTitle>
                                Email change pending
                            </AlertTitle>

                            <AlertDescription>
                                A change to {pendingEmail} is awaiting
                                confirmation. Check your inboxes for
                                instructions.
                            </AlertDescription>
                        </Alert>
                    )}

                    <form
                        onSubmit={emailForm.handleSubmit(changeEmail)}
                        noValidate
                        className="space-y-5"
                        aria-busy={isBusy}
                    >
                        <div className="space-y-2">
                            <Label htmlFor="new-email">
                                Change it to
                            </Label>

                            <Input
                                id="new-email"
                                type="email"
                                autoComplete="email"
                                placeholder="you@example.com"
                                maxLength={254}
                                readOnly={isBusy}
                                {...emailForm.register("newEmail")}
                                {...invalidProps("new-email-error", emailErrors.newEmail)}
                            />
                            <FieldError id="new-email-error" message={emailErrors.newEmail?.message} />
                        </div>

                        <p className="text-sm leading-7 text-muted-foreground">
                            We send a link to the new address. Your current one keeps
                            working until you tap it.
                        </p>

                        <div aria-live="polite">
                            <FormFeedback feedback={emailFeedback} />
                        </div>

                        <div className="pt-1">
                            <Button size="lg" type="submit" disabled={isBusy} className="min-h-[50px] rounded-full bg-[#151412] px-6 font-heading text-[16px] font-extrabold text-[#F4F0E6] hover:bg-[#151412]/90">
                                {isBusy
                                    ? "Sending the link…"
                                    : "Send the link"}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </section>
    );
}