import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/utils/supabase/server";
import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { CustomerNav } from "@/components/site/customer-nav";

// Signed-in area: keep it out of search results.
export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

function DashboardLoading() {
    return (
        <div className="space-y-6">

            <div className="h-64 animate-pulse rounded-xl bg-white" />
        </div>
    );
}

async function DashboardShell({
    children,
}: {
    children: React.ReactNode;
}) {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    return <main>{children}</main>;
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {

    return (
        <div className="flex min-h-dvh flex-col bg-[#F4F0E6] text-[#151412]">
            {/* The nav reads the current path to say which tab you
                are on, which is only known at request time. Streaming
                it keeps the rest of the shell prerenderable; without
                this every page under /dashboard fails the production
                build, which `npm run dev` never shows. */}
            {/* The bar, then the tabs at the foot. The stand-in has to
                be the ink the bar will be and the height it will be at
                this width, or the page opens with a cream gap that turns
                dark as the session arrives (mockup 206, scenario 5). */}
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            <Suspense fallback={null}>
                <CustomerNav />
            </Suspense>

            {/* The tabs are fixed over the foot of a phone. The room
                below them is the footer's now -- 104px and the home
                indicator (mockup 209) -- because the footer shows on a
                phone here, and reserving it twice left a gap. */}
            {/* 16px each side on a phone: 76, 77, 78, 157 to 161,
                227 and 228 all draw that, and px-6 made every card on
                every one of those pages 342 where the mockup has 358.
                On a desktop the 1120 column is centred, so the
                gutter there is whatever is left over -- 80 at 1280,
                which is what 228 draws. */}
            <div
                className="flex-1 px-4 pt-1 sm:px-10"
            >
                <div className="mx-auto max-w-[1120px]">
                    <Suspense fallback={<DashboardLoading />}>
                        <DashboardShell>{children}</DashboardShell>
                    </Suspense>
                </div>
            </div>

            <CustomerFooter variant="area" />
        </div>
    );
}
