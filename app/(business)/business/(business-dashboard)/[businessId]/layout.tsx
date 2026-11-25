import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { BusinessMobileNav } from "@/components/business-mobile-nav";
import { BusinessPageLink } from "@/components/business-page-link";
import { BusinessSidebarNav } from "@/components/business-sidebar-nav";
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
        <div className="bg-brand-paper">
            <div className="mx-auto flex max-w-7xl gap-8 px-6 py-8">
                <aside className="hidden w-64 shrink-0 lg:block">
                    <div className="rounded-xl border border-brand-ink/10 bg-white p-5">
                        <Skeleton className="h-10 w-full rounded-lg" />
                        <Skeleton className="mt-5 h-8 w-48 rounded-lg" />
                        <Skeleton className="mt-3 h-6 w-24 rounded-full" />

                        <Separator className="my-5" />

                        <div className="space-y-3">
                            {[1, 2, 3, 4, 5].map((item) => (
                                <Skeleton
                                    key={item}
                                    className="h-9 w-full rounded-lg"
                                />
                            ))}
                        </div>
                    </div>
                </aside>

                <main className="min-w-0 flex-1">
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="mt-8 h-96 w-full rounded-xl" />
                </main>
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
        <div className="bg-brand-paper">
            <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-8 lg:flex-row lg:items-start">
                <div className="flex items-center justify-between lg:hidden">
                    <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-semibold text-brand-ink">
                            <span className="truncate">{currentBusiness.name}</span>

                            <BusinessPageLink business={currentBusiness} />
                        </p>

                        <p className="text-sm text-brand-ink/70">
                            Business management
                        </p>
                    </div>

                    <BusinessMobileNav
                        businessId={businessId}
                        businessName={currentBusiness.name}
                        businessSlug={currentBusiness.slug}
                        businessLogoUrl={currentBusiness.logo_url}
                        approvalStatus={currentBusiness.approval_status}
                        reviewRequested={Boolean(currentBusiness.review_requested_at)}
                        tier={plan.tier}
                        trialing={plan.trialing}
                        canManage={canManage}
                        businesses={businesses}
                    />
                </div>

                <aside className="hidden w-64 shrink-0 lg:sticky lg:top-24 lg:block">
                    <div className="rounded-xl border border-brand-ink/10 bg-white p-5 shadow-sm">
                        <BusinessSwitcher
                            currentBusinessId={businessId}
                            businesses={businesses}
                        />

                        <Separator className="my-5" />

                        {/* The page customers see, a click from every
                            dashboard page rather than only the overview.
                            A business still waiting for approval sees its
                            own page as a preview. */}
                        <h2 className="flex items-start gap-1.5 text-xl font-semibold text-brand-ink">
                            <span className="min-w-0">{currentBusiness.name}</span>

                            <BusinessPageLink business={currentBusiness} className="mt-1" />
                        </h2>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <BusinessStatusBadge
                                status={currentBusiness.approval_status}
                                reviewRequested={Boolean(currentBusiness.review_requested_at)}
                            />

                            <BusinessPlanBadge tier={plan.tier} trialing={plan.trialing} />
                        </div>

                        <Separator className="my-5" />

                        <BusinessSidebarNav
                            businessId={businessId}
                            canManage={canManage}
                        />

                        <Separator className="my-5" />

                        <FeedbackDialog businessId={businessId} />
                    </div>
                </aside>

                <main className="min-w-0 flex-1">{children}</main>
            </div>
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