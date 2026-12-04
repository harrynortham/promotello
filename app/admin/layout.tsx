import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminNav } from "@/components/admin-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { dueColumns, toDueLeads, WAITING_STAGES } from "@/lib/sales-due";
import { dueToday } from "@/lib/sales-pipeline";
import { createClient } from "@/utils/supabase/server";
import { countToSort } from "@/lib/to-sort.server";

// Signed-in area: keep it out of search results.
export const metadata: Metadata = {
    title: "Admin",
    robots: { index: false, follow: false },
};

// The shell's own shape while the counts arrive, not a generic slab.
// docs/DASHBOARD-PAGES.md §4: the fallback has to be the page, or it
// rearranges rather than fades. Dark surfaces tint from the paper --
// Skeleton's bg-muted is a light-theme token and reads as a pale slab
// on ink.
function NavLoading() {
    return (
        <>
            <div className="sticky top-5 hidden h-[calc(100dvh-2.5rem)] w-[248px] shrink-0 flex-col rounded-[24px] bg-brand-ink px-3 py-[18px] lg:flex">
                <div className="px-3 pb-5">
                    <Skeleton className="h-6 w-[150px] bg-brand-paper/15" />
                </div>

                <div className="flex min-h-0 flex-1 flex-col gap-0.5">
                    {/* One per link, and the group labels between them,
                        so nothing moves when the real nav lands. */}
                    {[1, 3, 2, 4, 3].map((count, group) => (
                        <div key={group} className={group === 0 ? "" : "mt-5"}>
                            {group > 0 && (
                                <Skeleton className="mb-1.5 ml-3 h-3 w-14 bg-brand-paper/10" />
                            )}

                            <div className="flex flex-col gap-0.5">
                                {Array.from({ length: count }, (_, index) => (
                                    <Skeleton
                                        key={index}
                                        className="h-10 rounded-xl bg-brand-paper/10"
                                    />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-auto border-t border-[#3A3731] pt-3">
                    <Skeleton className="mb-2 h-9 bg-brand-paper/10" />
                    <Skeleton className="h-10 rounded-xl bg-brand-paper/10" />
                </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[20px] bg-brand-ink px-4 py-3 lg:hidden">
                <Skeleton className="h-6 w-[150px] bg-brand-paper/15" />
                <Skeleton className="size-11 rounded-full bg-brand-paper/10" />
            </div>
        </>
    );
}


// The page's own fallback, in the shape every admin page shares: a
// 44px title, a line under it, then the first card.
function ContentLoading() {
    return (
        <div role="status" aria-label="Loading" className="space-y-6">
            <Skeleton className="h-11 w-72 max-w-full" />
            <Skeleton className="h-5 w-80 max-w-full" />
            <Skeleton className="h-80 rounded-[20px]" />
        </div>
    );
}

async function requireAdmin() {
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/admin");
    }

    const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");

    if (error || !isAdmin) {
        redirect("/dashboard");
    }

    return supabase;
}

async function AdminNavWithCounts() {
    const supabase = await requireAdmin();

    // Everything the menu puts a number on. The three that are new --
    // the sales ones and the edits -- are the same queries the pages
    // they belong to already run, so a count and the list behind it
    // cannot say different things.
    const [
        { count: unread },
        { data: editRows },
        { count: billing },
        { count: feedback },
        { data: waitingRows },
        { data: me },
    ] = await Promise.all([
        // What To read holds: a live page nobody here has looked at
        // yet. Not a queue -- a finished page publishes itself
        // (20270503090000) -- so counting approval_status = 'pending'
        // counted a state that no longer happens and read as nought
        // whatever was waiting.
        supabase
            .from("businesses")
            .select("id", { count: "exact", head: true })
            .in("approval_status", ["approved", "pending"])
            .is("checked_at", null)
            .not("review_requested_at", "is", null)
            .is("closed_at", null),
        supabase.from("business_edits").select("business_id").is("reviewed_at", null),
        supabase
            .from("billing_alerts")
            .select("id", { count: "exact", head: true })
            .is("resolved_at", null),
        supabase
            .from("business_feedback")
            .select("id", { count: "exact", head: true })
            .is("read_at", null),
        supabase.from("leads").select(dueColumns).in("stage", WAITING_STAGES),
        supabase.auth.getUser(),
    ]);

    const toSort = await countToSort(supabase);

    // One per business, as To read groups them.
    const changed = new Set(
        (editRows ?? []).map((row) => (row as { business_id: string }).business_id),
    ).size;

    const due = dueToday(toDueLeads(waitingRows ?? []), new Date());
    const sales = due.followUp.length + due.letter.length;
    const review = (unread ?? 0) + changed;

    const counts = {
        // Today carries the sum of everything below it, so the one
        // number on the first row says whether there is anything to
        // open the admin for.
        today: sales + review + (billing ?? 0) + (feedback ?? 0) + toSort.count,
        sales,
        review,
        feedback: feedback ?? 0,
        billing: billing ?? 0,
        toSort: toSort.count,
    };

    const user = me.user;
    const name =
        (user?.user_metadata?.full_name as string | undefined)?.trim() ||
        user?.email?.split("@")[0] ||
        "Admin";

    return <AdminNav counts={counts} name={name} />;
}

async function AdminContent({ children }: { children: ReactNode }) {
    await requireAdmin();
    return <>{children}</>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
    return (
        // The admin is its own place: no site header, no site footer.
        // Both belonged to a visitor looking around, and an admin is
        // not one -- they cost a band of chrome at the top and bottom
        // of fourteen working screens.
        <div className="min-h-dvh bg-brand-paper p-5 text-brand-ink">
            <div className="mx-auto flex max-w-[1400px] flex-col gap-7 lg:flex-row lg:items-start">
                <Suspense fallback={<NavLoading />}>
                    <AdminNavWithCounts />
                </Suspense>

                <main id="admin-content" className="min-w-0 flex-1">
                    <Suspense fallback={<ContentLoading />}>
                        <AdminContent>{children}</AdminContent>
                    </Suspense>
                </main>
            </div>
        </div>
    );
}
