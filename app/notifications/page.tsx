import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { bioAccent } from "@/lib/bio-sections";
import { redirect } from "next/navigation";

import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { CustomerNav } from "@/components/site/customer-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";
import { NotificationsLive } from "@/components/site/notifications-live";
import { NotificationList, type NotificationRow } from "./notification-list";

// One list per person, whichever side of the site they came from: a
// customer who also runs a shop has one of these, not two.
//
// It is neither the customer area nor the business dashboard, so it
// takes the shell /account uses — the same header, the same footer —
// without the settings navigation, which belongs to /account alone.

export const metadata: Metadata = {
    title: "Notifications",
    robots: { index: false, follow: false },
};

// A screenful at a time. More is a press of a button, not a page.
const PAGE_SIZE = 30;

function NotificationsLoading() {
    return (
        <div role="status" aria-label="Loading your notifications" className="space-y-3">
            {[1, 2, 3, 4].map((row) => (
                <Skeleton key={row} className="h-24 rounded-xl" />
            ))}
        </div>
    );
}

async function Notifications() {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/notifications");
    }

    // RLS answers "whose": this is already only theirs.
    const [{ data: rows }, { count: businessCount }] = await Promise.all([
        supabase
            .from("notifications")
            .select("id, type, title, body, href, read_at, created_at, businesses ( name, logo_url, bio_accent )")
            .order("created_at", { ascending: false })
            // One more than we will show, so "Show more" knows.
            .limit(PAGE_SIZE * 4),
        supabase.from("business_members").select("business_id", { count: "exact", head: true }),
    ]);

    const notifications: NotificationRow[] = (rows ?? []).map((row) => {
        const business = Array.isArray(row.businesses) ? row.businesses[0] : row.businesses;

        return {
            id: row.id,
            // What kind it is, which picks the mark on its row (229).
            type: row.type,
            title: row.title,
            body: row.body,
            href: row.href,
            readAt: row.read_at,
            createdAt: row.created_at,
            businessName: business?.name ?? null,
            businessLogoUrl: business?.logo_url ?? null,
            businessAccent: bioAccent(business?.bio_accent),
        };
    });

    return (
        <>
            {/* Anything landing while this page is open lands on the
                page too, rather than waiting for a click. */}
            <NotificationsLive userId={user?.id} />

            <NotificationList
                notifications={notifications}
            // Which business a row is about only helps somebody with
            // more than one.
                showBusinessNames={(businessCount ?? 0) > 1}
                pageSize={PAGE_SIZE}
            />
        </>
    );
}

export default function NotificationsPage() {


    return (
        <div className="flex min-h-dvh flex-col bg-[#F4F0E6] text-[#151412]">
            {/* Streamed for the reason app/dashboard/layout.tsx
                gives: the nav reads the current path, which is only
                known at request time, and a bare one fails the
                production build. */}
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

            <div
                className="flex-1 px-6 pt-8 sm:px-10 lg:pt-12"
            >
                <div className="mx-auto max-w-3xl">
                    <h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>

                    <p className="mt-3 max-w-2xl text-brand-ink/65">
                        What has happened with your offers, your vouchers and the
                        places you follow. We email you as well &mdash;{" "}
                        <Link
                            href="/account/emails"
                            className="font-medium text-brand-ink underline underline-offset-4 hover:text-brand-accent-text"
                        >
                            choose which emails you get
                        </Link>
                        .
                    </p>

                    <div className="mt-8">
                        <Suspense fallback={<NotificationsLoading />}>
                            <Notifications />
                        </Suspense>
                    </div>
                </div>
            </div>

            <CustomerFooter variant="area" />
        </div>
    );
}
