import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { BusinessPageLink } from "@/components/business-page-link";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { BusinessTabsNav } from "@/components/business-tabs-nav";
import { BusinessBottomNav } from "@/components/business-bottom-nav";
import { DashboardSurface } from "@/components/dashboard-surface";
import { BusinessSwitcher } from "@/components/business-switcher";
import { BusinessPlanBadge } from "@/components/business-plan-badge";
import { BusinessStatusBadge } from "@/components/business-status-badge";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { businessPlan } from "@/lib/billing";
import { createClient } from "@/utils/supabase/server";
import { unclaimedPreview } from "@/lib/previews";

type BusinessLayoutProps = {
    children: React.ReactNode;
    params: Promise<{
        businessId: string;
    }>;
};

type Business = {
    id: string;
    // For the link out to the page customers see.
    slug: string;
    name: string;
    // One object, not an array: business_id is the primary key of
    // business_previews, so PostgREST embeds it to-one.
    business_previews: { claimed_at: string | null } | { claimed_at: string | null }[] | null;
    logo_url: string | null;
    approval_status: string;
    review_requested_at: string | null;
};

function BusinessLayoutLoading() {
    return (
        <div className="min-h-screen bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-7xl space-y-8 px-6 py-8 pb-28 lg:pb-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <Skeleton className="h-8 w-56 rounded-lg bg-brand-paper/10" />
                        <Skeleton className="mt-2 h-6 w-32 rounded-full bg-brand-paper/10" />
                    </div>

                    <Skeleton className="h-11 w-32 rounded-full bg-brand-paper/10" />
                </div>

                <div className="hidden flex-wrap gap-2 lg:flex">
                    {[1, 2, 3, 4, 5].map((item) => (
                        <Skeleton key={item} className="h-11 w-28 rounded-full bg-brand-paper/10" />
                    ))}
                </div>

                <Skeleton className="h-96 w-full rounded-[22px] bg-brand-paper/10" />
            </div>
        </div>
    );
}

async function BusinessLayoutContent({
    children,
    params,
}: BusinessLayoutProps) {
    await connection();

    const { businessId } = await params;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: memberships } = await supabase
        .from("business_members")
        .select(
            `
                role,
                business_id,
                businesses (
                    id,
                    slug,
                    name,
                    logo_url,
                    approval_status,
                    review_requested_at,
                    business_previews ( claimed_at )
                )
            `,
        )
        .eq("user_id", user.id);

    const membership = memberships?.find(
        (item) => item.business_id === businessId,
    );

    if (!membership) {
        redirect("/business/dashboard");
    }

    const currentBusiness = Array.isArray(membership.businesses)
        ? membership.businesses[0]
        : membership.businesses;

    if (!currentBusiness) {
        redirect("/business/dashboard");
    }

    // Which plan they are on, said where they already look to see
    // whether the page is live. Nothing is shown on Free.
    const plan = await businessPlan(supabase, businessId).catch(
        () => ({ tier: "free" as const, trialing: false }),
    );

    const businesses: Business[] =
        memberships
            ?.map((item) => {
                const business = Array.isArray(item.businesses)
                    ? item.businesses[0]
                    : item.businesses;

                // PostgREST's inferred shape says business_previews is an
                // array; business_id is its primary key, so it is really one
                // object or nothing. Business says so, and this is where the
                // two meet.
                return business as unknown as Business | null;
            })
            .filter(
                (business): business is Business =>
                    Boolean(business?.id && business?.slug && business?.name),
            )
            // Previews nobody has claimed aren't businesses this person runs,
            // but the one they are standing on stays, or the switcher would
            // be missing the page it is on.
            .filter((business) => business.id === businessId || !unclaimedPreview(business)) ?? [];

    const canManage =
        membership.role === "owner" || membership.role === "admin";

    return (
        // The dashboard is dark now (docs/restyle/mockups/
        // 01-dashboard-today.html): ink behind, paper cards on top. It
        // is a working surface rather than a page to read, and the
        // mockups draw it as one.
        <div className="min-h-screen bg-brand-ink text-brand-paper">
            {/* Room at the foot for the bottom bar, which floats over
                everything on a phone. */}
            <div className="mx-auto max-w-7xl space-y-8 px-6 py-8 pb-28 lg:pb-8">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-start gap-1.5">
                            <h2 className="min-w-0 truncate font-heading text-2xl font-extrabold tracking-tight">
                                {currentBusiness.name}
                            </h2>

                            <BusinessPageLink business={currentBusiness} className="mt-1.5" />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            {/* Both badges are built for a light page:
                                an outline badge takes the foreground
                                colour, which is ink, and an ink badge on
                                ink is a blank pill. */}
                            <BusinessStatusBadge
                                status={currentBusiness.approval_status}
                                reviewRequested={Boolean(currentBusiness.review_requested_at)}
                                className="border-brand-paper/25 bg-transparent text-brand-paper"
                            />

                            <BusinessPlanBadge
                                tier={plan.tier}
                                trialing={plan.trialing}
                                className="border-brand-paper/25 text-brand-paper"
                            />
                        </div>
                    </div>

                    {/* Its own line on a phone, where the switcher
                        and the button together are wider than the
                        screen; beside the name once there is room. */}
                    <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:shrink-0">
                        {/* The switcher's own trigger is w-full, so
                            it needs a box that can shrink or it takes
                            the row and pushes the button off the
                            side. */}
                        <div className="min-w-0 flex-1 lg:max-w-56">
                            <BusinessSwitcher
                                currentBusinessId={businessId}
                                businesses={businesses}
                            />
                        </div>

                        <Button
                            render={<Link href={`/business/${businessId}/offers/new`} />}
                            nativeButton={false}
                            className="shrink-0 font-heading font-extrabold"
                        >
                            New offer
                        </Button>
                    </div>
                </header>

                {/* Pills on a wide screen, a bottom bar on a phone.
                    Both read the same five destinations. */}
                <div className="hidden lg:block">
                    <BusinessTabsNav businessId={businessId} canManage={canManage} />
                </div>

                <DashboardSurface businessId={businessId}>{children}</DashboardSurface>

                <FeedbackDialog businessId={businessId} />
            </div>

            <BusinessBottomNav businessId={businessId} canManage={canManage} />
        </div>
    );
}

export default function BusinessLayout({
    children,
    params,
}: BusinessLayoutProps) {
    return (
        <Suspense fallback={<BusinessLayoutLoading />}>
            <BusinessLayoutContent params={params}>
                {children}
            </BusinessLayoutContent>
        </Suspense>
    );
}