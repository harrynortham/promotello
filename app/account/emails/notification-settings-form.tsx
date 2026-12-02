"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/utils/supabase/client";

type NotificationSettings = {
    followed_business_emails_enabled: boolean;
    local_deals_enabled: boolean;
    product_updates_enabled: boolean;
    feedback_requests_enabled: boolean;
    business_tips_enabled: boolean;
};

type NotificationSettingsFormProps = {
    email: string;
    initialSettings: NotificationSettings;
    followedBusinesses: React.ReactNode;
};

type Feedback = {
    type: "success" | "error";
    message: string;
} | null;

const preferences = [
    {
        key: "followed_business_emails_enabled",
        title: "New offers from places you follow",
        description:
            "The moment a place you follow puts one live. You can mute single places below.",
    },
    {
        key: "business_tips_enabled",
        title: "Tips for your place",
        description:
            "A few emails to help you finish setting up. Trial and billing notices always arrive.",
    },
    {
        key: "local_deals_enabled",
        title: "Deals and discoveries",
        description:
            "Offers and places you might like.",
    },
    {
        key: "product_updates_enabled",
        title: "What’s new at Promotello",
        description:
            "New features and ways to use them.",
    },
    {
        key: "feedback_requests_enabled",
        title: "Feedback and research",
        description:
            "Now and then, a chance to tell us what you think.",
    },
] satisfies {
    key: keyof NotificationSettings;
    title: string;
    description: string;
}[];

function settingsMatch(
    first: NotificationSettings,
    second: NotificationSettings,
) {
    return (
        first.followed_business_emails_enabled === second.followed_business_emails_enabled &&
        first.local_deals_enabled === second.local_deals_enabled &&
        first.product_updates_enabled === second.product_updates_enabled &&
        first.feedback_requests_enabled === second.feedback_requests_enabled &&
        first.business_tips_enabled === second.business_tips_enabled
    );
}

export default function NotificationSettingsForm({
    email,
    initialSettings,
    followedBusinesses,
}: NotificationSettingsFormProps) {
    const router = useRouter();
    const busyRef = useRef(false);

    const [settings, setSettings] =
        useState<NotificationSettings>(initialSettings);

    const [savedSettings, setSavedSettings] =
        useState<NotificationSettings>(initialSettings);

    const [isSaving, setIsSaving] = useState(false);
    const [feedback, setFeedback] = useState<Feedback>(null);

    const hasChanges = !settingsMatch(settings, savedSettings);

    function updatePreference(
        key: keyof NotificationSettings,
        checked: boolean,
    ) {
        setSettings((current) => ({
            ...current,
            [key]: checked,
        }));

        setFeedback(null);
    }

    async function savePreferences(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (busyRef.current || !hasChanges) {
            return;
        }

        busyRef.current = true;
        setIsSaving(true);
        setFeedback(null);

        const submittedSettings = { ...settings };

        try {
            const supabase = createClient();

            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser();

            if (userError || !user) {
                throw new Error(
                    "Your session could not be verified. Please sign in again.",
                );
            }

            const { error } = await supabase
                .from("account_notification_settings")
                .upsert(
                    {
                        user_id: user.id,
                        ...submittedSettings,
                    },
                    { onConflict: "user_id" },
                );

            if (error) {
                throw new Error(
                    "We couldn’t save your preferences. Please try again.",
                );
            }

            setSavedSettings(submittedSettings);

            setFeedback({
                type: "success",
                message: "Your notification preferences have been saved.",
            });

            router.refresh();
        } catch (error) {
            setFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Something went wrong. Please try again.",
            });
        } finally {
            busyRef.current = false;
            setIsSaving(false);
        }
    }

    return (
        <section className="flex flex-col gap-[18px]">

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>
                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                        What we send you
                    </CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        Sent to{" "}
                        <span className="break-all font-semibold">
                            {email || "your account email"}
                        </span>
                        .
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <form
                        onSubmit={savePreferences}
                        className="space-y-6"
                        aria-busy={isSaving}
                    >
                        <div className="divide-y">
                            {preferences.map((preference) => {
                                const inputId = `notification-${preference.key}`;
                                const descriptionId = `${inputId}-description`;

                                return (
                                    <div
                                        key={preference.key}
                                        className="flex items-start justify-between gap-5 py-6 first:pt-0 last:pb-0"
                                    >
                                        <div className="flex items-start gap-3">

                                            <div>
                                                <Label
                                                    htmlFor={inputId}
                                                    className="cursor-pointer text-[16px] font-semibold leading-[1.4] text-[#151412]"
                                                >
                                                    {preference.title}
                                                </Label>

                                                <p
                                                    id={descriptionId}
                                                    className="mt-1 max-w-[520px] text-[14px] leading-[1.5] text-[#4F4A42]"
                                                >
                                                    {preference.description}
                                                </p>
                                            </div>
                                        </div>

                                        <span className="flex shrink-0 items-center gap-2">
                                            <span
                                                aria-hidden="true"
                                                className="text-[14px] font-semibold"
                                            >
                                                {settings[preference.key] ? "On" : "Off"}
                                            </span>

                                        <Switch
                                            id={inputId}
                                            checked={
                                                settings[preference.key]
                                            }
                                            onCheckedChange={(checked) =>
                                                updatePreference(
                                                    preference.key,
                                                    checked,
                                                )
                                            }
                                            aria-describedby={descriptionId}
                                            disabled={isSaving}
                                            size="lg"
                                            className="border-2 border-[#151412]"
                                            style={
                                                {
                                                    "--switch-w": "52px",
                                                    "--switch-thumb": "22px",
                                                    "--switch-travel": "22px",
                                                    "--switch-on": "#C8F53C",
                                                    "--switch-off": "#FFFFFF",
                                                    "--switch-knob": "#151412",
                                                } as React.CSSProperties
                                            }
                                        />
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        <div aria-live="polite" aria-atomic="true">
                            {feedback && (
                                <Alert kind={feedback.type === "error" ? "error" : "success"}>
                                    <AlertTitle>
                                        {feedback.type === "error"
                                            ? "Preferences not saved"
                                            : "All saved"}
                                    </AlertTitle>

                                    <AlertDescription>
                                        {feedback.message}
                                    </AlertDescription>
                                </Alert>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 border-t border-[#E4DFD3] pt-4">

                            <Button
                                size="lg"
                                type="submit"
                                disabled={isSaving || !hasChanges}
                                className="min-h-[50px] rounded-full bg-[#151412] px-6 font-heading text-[16px] font-extrabold text-[#F4F0E6] hover:bg-[#151412]/90"
                            >
                                {isSaving ? "Saving…" : "Save"}
                            </Button>

                            <p className="m-0 text-[14px] text-[#4F4A42]">
                                {hasChanges
                                    ? "Unsaved changes."
                                    : "Nothing to save."}
                            </p>
                        </div>
                    </form>
                </CardContent>
            </Card>

            {followedBusinesses}

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>
                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                        Always sent
                    </CardTitle>
                </CardHeader>

                <CardContent>
                    

                    <p className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        Sign-in codes, email confirmations and security notices. You can&rsquo;t switch these off, because your account needs them. Separate from
                        optional updates.
                    </p>
                </CardContent>
            </Card>

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>
                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                        Emails about your place
                    </CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        Daily summaries and offer alerts are set for each place, in its
                        own dashboard.
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <Button
                        render={<Link href="/business/dashboard" />}
                        nativeButton={false}
                        variant="outline"
                        size="lg"
                        className="min-h-[50px] self-start rounded-full border-2 border-[#151412] bg-transparent px-[22px] text-[16px] font-semibold text-[#151412]"
                    >
                        Open your place&rsquo;s settings
                    </Button>
                </CardContent>
            </Card>
        </section>
    );
}