import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/utils/supabase/server";
import { CustomerFooter } from "@/components/site/customer-footer";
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
            <Suspense fallback={<div className="h-[76px]" />}>
                <CustomerNav />
            </Suspense>

            {/* The tabs are fixed over the foot of a phone, so the page
                keeps their height clear below it: 52 of tab, 12 of
                padding, 12 of margin, and whatever the home indicator
                takes. */}
            <div
                className="flex-1 px-6 pt-1 sm:px-10"
                style={{ paddingBottom: "calc(88px + env(safe-area-inset-bottom))" }}
            >
                <div className="mx-auto max-w-[1120px]">
                    <Suspense fallback={<DashboardLoading />}>
                        <DashboardShell>{children}</DashboardShell>
                    </Suspense>
                </div>
            </div>

            <CustomerFooter />
        </div>
    );
}
