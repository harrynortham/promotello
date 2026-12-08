import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { BusinessSidebarNav } from "@/components/business-sidebar-nav";
import { BusinessBottomNav } from "@/components/business-bottom-nav";
import { DashboardSectionNav } from "@/components/dashboard-section-nav";
import { DashboardBell } from "@/components/dashboard-bell";
import { AppFooter } from "@/components/site/footers";
import { DashboardPhoneBar } from "@/components/dashboard-phone-bar";
import { DashboardSurface } from "@/components/dashboard-surface";
import { businessPlan } from "@/lib/billing";
import { placesYouRun } from "@/lib/previews";
import { createClient } from "@/utils/supabase/server";

type BusinessLayoutProps = {
    children: React.ReactNode;
    params: Promise<{
        businessId: string;
    }>;
};


// The shell, while the layout works out who is looking.
//
// This is the first thing on screen for every dashboard page, and it
// was still drawing the layout that was replaced: a centred
// max-w-7xl column with a row of five pills across the top, from the
// setup-and-dashboard-flow mockup. The rail went in instead
// (mockups 57 to 69) and this was not changed with it, so the shell
// appeared as a centred column and then jumped 256px right when the
// real one arrived, on every page, every cold load.
//
// So it is the rail and the column beside it, at the same widths:
// w-[232px] sticky at top-5, gap-6, flex-[999_1_640px], and the
// section pills at the 46px they render. The page's own skeleton
// takes over inside this one, which is why the body is left as a
// plain block -- it is replaced by something that knows what page it
// is, and both are shimmer, so there is nothing to jump.
function BusinessLayoutLoading() {
    return (
        <div className="min-h-screen bg-brand-ink p-5 text-brand-paper">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-start gap-6 pb-28 lg:pb-0">
                <Skeleton className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[232px] shrink-0 rounded-3xl bg-brand-paper/10 lg:block" />

                <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-6 pb-6 sm:px-2">
                    {/* The section pills, which are the same two or
                        three words on every page in a section. */}
                    <div className="flex flex-nowrap gap-2">
                        <Skeleton className="h-[46px] w-[85px] shrink-0 rounded-full bg-brand-paper/10" />
                        <Skeleton className="h-[46px] w-[176px] shrink-0 rounded-full bg-brand-paper/10" />
                    </div>

                    <Skeleton className="h-[560px] w-full rounded-3xl bg-brand-paper/10" />
                </div>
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
        redirect(`/login?next=/business/${businessId}`);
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

    // What "Switch place" counts. The chooser it links to drops
    // unclaimed previews, so counting raw memberships offered an admin
    // ten places and then sent them back to the one they were on.
    const placesRun = Math.max(placesYouRun(memberships).length, 1);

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
                    shopCount={placesRun}
                    role={membership.role}
                />
            </div>

            <div className="mx-auto flex max-w-[1400px] flex-wrap items-start gap-6 pb-28 lg:pb-0">
                <BusinessSidebarNav
                    businessId={businessId}
                    businessName={currentBusiness.name}
                    canManage={canManage}
                    shopCount={placesRun}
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
                <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-6 pb-6 sm:px-2 lg:min-h-[calc(100vh-2.5rem)]">
                    {/* Above the page's own title, and outside the
                        surface: the pills are paper-on-ink either way,
                        and the surface may be a paper card
                        (docs/restyle/mockups/87, 89, 90). */}
                    {/* The pills and the bell share the top row, so
                        the bell sits at the top right of the dashboard
                        on a desktop. On Home the pills are a spacer of
                        the same height, so the bell holds its place
                        there too. */}
                    <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                            <DashboardSectionNav
                                businessId={businessId}
                                canManage={canManage}
                            />
                        </div>

                        <DashboardBell />
                    </div>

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