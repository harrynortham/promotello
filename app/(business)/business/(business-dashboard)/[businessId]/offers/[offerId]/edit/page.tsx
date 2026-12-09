import { redirect } from "next/navigation";
import { requireManager } from "@/lib/manager-only";
import { Suspense } from "react";
import { connection } from "next/server";

import { EditOfferLoading } from "@/components/dashboard-skeletons";
import { businessTier } from "@/lib/billing";
import { createClient } from "@/utils/supabase/server";
import EditOfferForm from "./edit-offer-form";

type PageProps = {
    params: Promise<{
        businessId: string;
        offerId: string;
    }>;
};

async function EditOfferContent({ params }: PageProps) {
    await connection();

    const { businessId, offerId } = await params;
    const supabase = await createClient();

    // A member could open this by address and press Save changes, which
    // RLS refused and the form then reported as a success -- it
    // redirected to the list as though it had worked (M8).
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // The offer they were editing, so signing back in lands them on it
    // rather than at the top of the dashboard (L12).
    if (!user) redirect(`/login?next=/business/${businessId}/offers/${offerId}/edit`);

    await requireManager(supabase, businessId, user.id);
    const tier = await businessTier(await createClient(), businessId).catch(() => "free");

    // The preview draws the card in the place's own name and colour,
    // which is the only way it is a preview of anything.
    const { data: business } = await supabase
        .from("businesses")
        .select("name, bio_accent")
        .eq("id", businessId)
        .maybeSingle();

    return (
        <EditOfferForm
            businessId={businessId}
            offerId={offerId}
            canSchedule={tier === "growth"}
            businessName={business?.name ?? null}
            accent={business?.bio_accent ?? null}
        />
    );
}

export default function EditOfferPage({ params }: PageProps) {
    return (
        <Suspense fallback={<EditOfferLoading />}>
            <EditOfferContent params={params} />
        </Suspense>
    );
}