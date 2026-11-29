import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiArrowRight, FiBell } from "react-icons/fi";

import { HelpAndLegalLinks } from "@/components/site/footers";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CardStackLoading } from "@/components/dashboard-skeletons";
import { CURRENT_SUBSCRIPTION_STATUSES } from "@/lib/billing";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";
import { CloseBusiness } from "./close-business";

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
    name: "That didn't match the business name. Nothing has changed.",
    owner: "Only an owner can close a business.",
    billing: "We couldn't cancel the subscription, so nothing was closed. Please try again, or cancel it on the Billing page first.",
    close: "We couldn't close that business. Please try again.",
};


async function SettingsContent({ params, searchParams }: PageProps) {
    await connection();

    const [{ businessId }, { error }] = await Promise.all([params, searchParams]);
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership || !["owner", "admin"].includes(membership.role)) {
        redirect(`/business/${businessId}`);
    }

    const { data: business } = await supabase
        .from("businesses")
        .select("id, name, closed_at")
        .eq("id", businessId)
        .single();

    if (!business) {
        notFound();
    }

    const isOwner = membership.role === "owner";

    const [{ data: members }, { data: subscription }, { count: posters }, { count: followers }, { data: programs }] =
        await Promise.all([
            supabase.rpc("get_business_team_members", { requested_business_id: businessId }),
            supabase
                .from("subscriptions")
                .select("status")
                .eq("business_id", businessId)
                .in("status", CURRENT_SUBSCRIPTION_STATUSES)
                .maybeSingle(),
            // Closing is abstract until it is counted: these are the
            // people and the things in windows it reaches.
            supabase
                .from("qr_codes")
                .select("id", { count: "exact", head: true })
                .eq("business_id", businessId)
                .is("archived_at", null),
            // The admin client, because the only select policy on
            // business_followers is user_id = auth.uid(). Asked through
            // the owner's own client this counted the businesses *they*
            // follow — so the close dialog told a business with forty
            // followers that it had none, and left out the best reason
            // not to go.
            createAdminClient()
                .from("business_followers")
                .select("user_id", { count: "exact", head: true })
                .eq("business_id", businessId),
            supabase
                .from("loyalty_programs")
                .select("id")
                .eq("business_id", businessId),
        ]);

    const programIds = (programs ?? []).map((program) => program.id);

    const { count: cardHolders } = programIds.length
        ? await supabase
              .from("loyalty_cards")
              .select("id", { count: "exact", head: true })
              .in("program_id", programIds)
              .is("finished_at", null)
        : { count: 0 };

    const teammates = ((members ?? []) as { user_id: string; email: string }[])
        .filter((member) => member.user_id !== user.id)
        .map((member) => member.email);

    return (
        <div>
            <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>

            <p className="mt-3 max-w-2xl text-brand-ink/65">
                Who hears from us when a customer claims something, and what happens to
                {" "}{business.name} if you ever stop. Worth a minute now, so the right
                person is the one being told.
            </p>

            {error && errorMessages[error] && (
                <Alert variant="destructive" className="mt-8">
                    <AlertTitle>Something went wrong</AlertTitle>
                    <AlertDescription>{errorMessages[error]}</AlertDescription>
                </Alert>
            )}

            <Card className="mt-8 rounded-xl border-brand-ink/10">
                <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex gap-4">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-accent/10 text-brand-accent-text">
                            <FiBell aria-hidden="true" className="size-5" />
                        </span>

                        <div>
                            <h2 className="font-semibold">Notifications</h2>
                            <p className="mt-1 text-sm leading-6 text-brand-ink/70">
                                Your daily summary, and alerts when an offer is fully claimed
                                or running low.
                            </p>
                        </div>
                    </div>

                    <Button
                        render={<Link href={`/business/${businessId}/settings/notifications`} />}
                        nativeButton={false}
                        variant="outline"
                        className="shrink-0"
                    >
                        Change
                        <FiArrowRight aria-hidden="true" />
                    </Button>
                </CardContent>
            </Card>

            {/* Only an owner, and only for this one business: running several
                means closing one must never read as closing the account. */}
            {isOwner && !business.closed_at && (
                <section className="mt-10 rounded-xl border border-brand-accent-text/30 bg-white p-6">
                    <h2 className="text-lg font-semibold">Close this business</h2>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-ink/70">
                        Takes {business.name} off Promotello: it leaves the directory, its
                        offers stop showing and nobody new can join its stamp card.
                        Nothing is deleted, customers keep what they have collected, and
                        you can reopen it whenever you like. Anything else you run is
                        untouched.
                    </p>

                    <div className="mt-5">
                        <CloseBusiness
                            businessId={businessId}
                            businessName={business.name}
                            teammates={teammates}
                            hasSubscription={Boolean(subscription)}
                            cardHolders={cardHolders ?? 0}
                            posters={posters ?? 0}
                            followers={followers ?? 0}
                        />
                    </div>
                </section>
            )}

            {/* The footer's links, for a phone: there is no footer bar
                in the dashboard, because one would sit on top of the
                tab bar (docs/restyle/mockups/83). Sign out is not
                here -- the account menu has it, and once is enough. */}
            <div className="mt-10">
                <HelpAndLegalLinks />
            </div>
        </div>
    );
}

export default function BusinessSettingsPage(props: PageProps) {
    return (
        <Suspense fallback={<CardStackLoading cards={2} eyebrow={false} action={false} />}>
            <SettingsContent {...props} />
        </Suspense>
    );
}
