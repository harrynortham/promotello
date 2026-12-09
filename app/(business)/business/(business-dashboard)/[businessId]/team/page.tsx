import { Suspense } from "react";

import { DarkPageLoading } from "@/components/dashboard-skeletons";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { createClient } from "@/utils/supabase/server";
import TeamManagement from "./team-management";

type PageProps = {
    params: Promise<{
        businessId: string;
    }>;
};

async function TeamContent({ params }: PageProps) {
    await connection();

    const { businessId } = await params;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/login?next=/business/${businessId}/team`);
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("role, businesses (id, name)")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .single();

    if (!membership || membership.role !== "owner") {
        notFound();
    }

    const { data: members } = await supabase.rpc(
        "get_business_team_members",
        {
            requested_business_id: businessId,
        },
    );

    const { data: isPlatformAdmin } = await supabase.rpc("is_platform_admin");

    const { data: invitations } = await supabase
        .from("business_invitations")
        .select("id, email, role, expires_at, accepted_at, created_at")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false });

    const business = Array.isArray(membership.businesses)
        ? membership.businesses[0]
        : membership.businesses;

    return (
        <TeamManagement
            businessId={businessId}
            businessName={business?.name ?? "Business"}
            suggestHandOver={isPlatformAdmin === true}
            initialMembers={members ?? []}
            initialInvitations={invitations ?? []}
        />
    );
}

export default function TeamPage({ params }: PageProps) {
    return (
        <Suspense fallback={<DarkPageLoading cards={4} side={2} />}>
            <TeamContent params={params} />
        </Suspense>
    );
}