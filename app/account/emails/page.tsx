import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";
import { FollowedBusinesses, type FollowedBusiness } from "./followed-businesses";
import NotificationSettingsForm from "./notification-settings-form";

async function NotificationsContent() {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: follows } = await supabase
        .from("business_followers")
        .select("business_id, emails_enabled, businesses ( slug, name, logo_url )")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

    const { data: settings, error } = await supabase
        .from("account_notification_settings")
        .select(
            `
                followed_business_emails_enabled,
                local_deals_enabled,
                product_updates_enabled,
                feedback_requests_enabled,
                business_tips_enabled
            `,
        )
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) {
        return (
            <section className="space-y-6">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight">
                        Email preferences
                    </h1>

                    <p className="mt-3 text-muted-foreground">
                        Which emails we send you, and which you&rsquo;d rather not have.
                        Everything that happens is on your{" "}
                        <Link
                            href="/notifications"
                            className="font-medium text-foreground underline underline-offset-4"
                        >
                            notifications
                        </Link>{" "}
                        either way.
                    </p>
                </div>

                <Alert kind="error">
                    <AlertTitle>
                        We couldn’t load your preferences
                    </AlertTitle>

                    <AlertDescription>
                        Please refresh the page and try again.
                    </AlertDescription>
                </Alert>
            </section>
        );
    }

    return (
        <NotificationSettingsForm
            email={user.email ?? ""}
            followedBusinesses={
                <FollowedBusinesses
                    follows={(follows ?? []) as unknown as FollowedBusiness[]}
                />
            }
            initialSettings={
                settings ?? {
                    followed_business_emails_enabled: true,
                    local_deals_enabled: false,
                    product_updates_enabled: false,
                    feedback_requests_enabled: false,
                    business_tips_enabled: true,
                }
            }
        />
    );
}

function NotificationsLoading() {
    return (
        <section
            role="status"
            aria-label="Loading notification preferences"
            className="space-y-6"
        >
            <Skeleton className="h-10 w-56" />
            <Skeleton className="h-5 w-80 max-w-full" />
            <Skeleton className="h-96 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
        </section>
    );
}

export default function AccountEmailsPage() {
    return (
        <div className="flex flex-col gap-[18px]">
            <header className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                    Emails
                </h1>

                <p className="m-0 max-w-[620px] text-[17px] leading-[1.5] text-[#4F4A42]">
                    Pick what lands in your inbox. Everything still shows in your{" "}
                    <Link
                        href="/notifications"
                        className="font-semibold underline underline-offset-4"
                    >
                        notifications
                    </Link>{" "}
                    either way.
                </p>
            </header>

            <Suspense fallback={<NotificationsLoading />}>
                <NotificationsContent />
            </Suspense>
        </div>
    );
}