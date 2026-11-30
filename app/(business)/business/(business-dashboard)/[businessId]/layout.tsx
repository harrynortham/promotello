import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { BusinessSidebarNav } from "@/components/business-sidebar-nav";
import { BusinessBottomNav } from "@/components/business-bottom-nav";
import { DashboardSectionNav } from "@/components/dashboard-section-nav";
import { AppFooter } from "@/components/site/footers";
import { DashboardPhoneBar } from "@/components/dashboard-phone-bar";
import { DashboardSurface } from "@/components/dashboard-surface";
import { businessPlan } from "@/lib/billing";
import { createClient } from "@/utils/supabase/server";

type BusinessLayoutProps = {
    children: React.ReactNode;
    params: Promise<{
        businessId: string;
    }>;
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

    const canManage =
        membership.role === "owner" || membership.role === "admin";

    return (
        // The rail and the page beside it, as every desktop
        // dashboard mockup draws it (docs/restyle/mockups/57 to 69).
        // This was a row of pills, taken from the earlier
        // setup-and-dashboard-flow mockup; the dashboard screens drawn
        // since all have the rail. A phone keeps the bottom bar, which
        // is right -- 55 and 56 are the phone screens and have neither.
        <div className="min-h-screen bg-brand-ink p-5 text-brand-paper">
            <div className="mx-auto max-w-[1400px] lg:hidden">
                <DashboardPhoneBar
                    businessName={currentBusiness.name}
                    shopCount={memberships?.length ?? 1}
                    role={membership.role}
                />
            </div>

            <div className="mx-auto flex max-w-[1400px] flex-wrap items-start gap-6 pb-28 lg:pb-0">
                <BusinessSidebarNav
                    businessId={businessId}
                    businessName={currentBusiness.name}
                    canManage={canManage}
                    shopCount={memberships?.length ?? 1}
                    role={membership.role}
                    plan={{
                        // A trial says so: the clock is running and
                        // the rail is the one thing on every screen.
                        label:
                            plan.tier === "free"
                                ? "Free plan"
                                : `${plan.tier === "growth" ? "Growth" : "Pro"} plan${
                                      plan.trialing ? " · Trial" : ""
                                  }`,
                        // Not to somebody on the team: buying the
                        // plan is the owner's business, and the rail
                        // is on every screen they look at.
                        showUpgrade: plan.tier === "free" && canManage,
                    }}
                />

                {/* A div, not a main: DashboardSurface renders the
                    <main> itself, and two of them nested is one too
                    many for a screen reader to make sense of. */}
                <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-6 px-2 pb-6 lg:min-h-[calc(100vh-2.5rem)]">
                    {/* Above the page's own title, and outside the
                        surface: the pills are paper-on-ink either way,
                        and the surface may be a paper card
                        (docs/restyle/mockups/87, 89, 90). */}
                    <DashboardSectionNav businessId={businessId} canManage={canManage} />

                    <DashboardSurface businessId={businessId}>{children}</DashboardSurface>

                    {/* Beside the rail, never under it: it is inside
                        the content column, and mt-auto puts it at the
                        bottom of a short page rather than halfway up. */}
                    <div className="mt-auto pt-4">
                        <AppFooter />
                    </div>
                </div>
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