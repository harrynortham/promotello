import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import AccountSettingsNav from "@/components/account-settings-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";
import { initialsFor } from "@/lib/user-profile";

// Signed-in area: keep it out of search results.
// Every page in here is one person's own account, read from their
// cookie: there is nothing to prerender and nothing that could be
// shared if there were. Saying so once here beats a Suspense boundary
// around each page's data access, and without it the production build
// fails on these routes -- which `npm run dev` never shows.
// "instant = false" and not dynamic = "force-dynamic": this project
// builds with cacheComponents, which refuses that older switch.
export const instant = false;

export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

type AccountLayoutProps = {
    children: ReactNode;
};

function AccountLoading() {
    return (
        <div
            role="status"
            aria-label="Loading your account"
            className="space-y-6"
        >
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-5 w-72 max-w-full" />
            <Skeleton className="h-80 rounded-xl" />
        </div>
    );
}

async function AccountShell({
    children,
}: AccountLayoutProps) {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    return <>{children}</>;
}

export default async function AccountLayout({ children }: AccountLayoutProps) {
    // Only for the phone bar's avatar (mockup 139). The guard that
    // matters still runs inside AccountShell, under Suspense.
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    const name =
        typeof user?.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : typeof user?.user_metadata?.name === "string"
              ? user.user_metadata.name
              : "";
    const initials = user ? initialsFor(name, user.email ?? "") : "";

    return (
        <div className="flex min-h-dvh flex-col bg-brand-paper text-brand-ink">

            {/* 20px above and below on a desktop, so the rail's own
                sticky top-5 lines up with the content beside it. */}
            <div className="flex-1 px-6 py-8 sm:px-10 lg:py-5">
                {/* Mockup 136: a 248px rail beside the pages, 28px
                    between them, and nothing wider than 1120 so a line
                    of text on a big screen is still a line somebody can
                    read. */}
                <div className="mx-auto flex max-w-[1036px] flex-col gap-5 lg:flex-row lg:gap-7">
                    {/* The rail stands the height of the screen with
                        20px above and below, which is what the business
                        dashboard does: sticky top-5, h-[calc(100vh-2.5rem)]. */}
                    <aside className="min-w-0 lg:sticky lg:top-5 lg:h-[calc(100vh-2.5rem)] lg:flex-[0_0_248px]">
                        <AccountSettingsNav initials={initials} />
                    </aside>

                    <main
                        id="account-content"
                        className="min-w-0 lg:max-w-[760px] lg:flex-[999_1_560px] lg:pb-8 lg:pt-3"
                    >
                        <Suspense fallback={<AccountLoading />}>
                            <AccountShell>
                                {children}
                            </AccountShell>
                        </Suspense>
                    </main>
                </div>
            </div>

        </div>
    );
}