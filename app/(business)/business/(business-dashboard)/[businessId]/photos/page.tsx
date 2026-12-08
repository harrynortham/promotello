import { redirect } from "next/navigation";
import { requireManager } from "@/lib/manager-only";
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { PhotosLoading } from "@/components/dashboard-skeletons";
import { PhotosManager } from "@/components/photos-manager";
import { businessHasPro } from "@/lib/billing";
import { photoLimit, type BusinessPhoto } from "@/lib/business-photos";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = { title: "Photos", robots: { index: false } };

type PageProps = { params: Promise<{ businessId: string }> };

async function PhotosContent({ params }: PageProps) {
    await connection();

    const { businessId } = await params;
    const supabase = await createClient();

    // A member of the team has Home and "Used and stamped" and nothing
    // else (docs/ACCOUNT-MENU.md). This screen had no role check of any
    // kind (M8).
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect(`/login?next=/business/${businessId}/photos`);

    await requireManager(supabase, businessId, user.id);

    const { data: business } = await supabase
        .from("businesses")
        .select("id, name, business_handles ( handle, is_current )")
        .eq("id", businessId)
        .maybeSingle();

    if (!business) notFound();

    // Their own, paused ones included: the dashboard has to show what
    // it is holding, not only what the plan is showing.
    const { data: photos } = await supabase
        .from("business_photos")
        .select("id, storage_path, caption, sort_order, plan_paused_at")
        .eq("business_id", businessId)
        .order("sort_order")
        .order("created_at");

    const hasPro = await businessHasPro(supabase, businessId).catch(() => false);

    // Their page, for "View my page". No handle means there is not one
    // to open yet.
    const handle = (business.business_handles ?? []).find(
        (row: { is_current: boolean }) => row.is_current,
    )?.handle;

    return (
        <PhotosManager
            businessId={businessId}
            businessName={business.name}
            photos={(photos ?? []) as BusinessPhoto[]}
            limit={photoLimit(hasPro)}
            hasPro={hasPro}
            pagePath={handle ? `/@${handle}` : null}
        />
    );
}

export default function PhotosPage({ params }: PageProps) {
    return (
        <Suspense fallback={<PhotosLoading />}>
            <PhotosContent params={params} />
        </Suspense>
    );
}
