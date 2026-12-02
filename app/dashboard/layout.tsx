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

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // Only so the bell can count what is waiting; the guard that
    // matters is in DashboardShell, under Suspense.
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    return (
        <div className="flex min-h-dvh flex-col bg-[#F4F0E6] text-[#151412]">
            <CustomerNav userId={user?.id} />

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
