import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH } from "../global-setup";

// resend_business_invitation (20270413090000). The rules live in the
// database, so they are tested there: a page that hides a button is
// not a check, and neither is a page that shows one.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
    });

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

async function signedIn(email: string, password: string) {
    const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } },
    );

    await client.auth.signInWithPassword({ email, password });
    return client;
}

async function seedBusiness(ownerId: string) {
    const { data } = await admin()
        .from("businesses")
        .insert({ name: `E2E Resend ${Date.now()}`, category: "Testing", approval_status: "pending" })
        .select("id")
        .single();

    await admin()
        .from("business_members")
        .insert({ business_id: data!.id, user_id: ownerId, role: "owner" });

    return data!.id as string;
}

async function seedInvitation(businessId: string, ownerId: string, over: Record<string, unknown> = {}) {
    const { data } = await admin()
        .from("business_invitations")
        .insert({
            business_id: businessId,
            invited_by: ownerId,
            email: `e2e-resend-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`,
            role: "member",
            ...over,
        })
        .select("id, invitation_token, expires_at")
        .single();

    return data!;
}

test("sending again gives a new token and another seven days", async () => {
    const { businessUserId, businessEmail, testPassword } = state();
    const businessId = await seedBusiness(businessUserId);

    try {
        // Already dead: expired yesterday.
        const before = await seedInvitation(businessId, businessUserId, {
            expires_at: new Date(Date.now() - 86_400_000).toISOString(),
        });

        const owner = await signedIn(businessEmail, testPassword);
        const { data: after, error } = await owner.rpc("resend_business_invitation", {
            requested_invitation_id: before.id,
        });

        expect(error, "an owner may send it again").toBeNull();

        // A link in the old email stops working, which is what
        // "send again" has to mean.
        expect(after.invitation_token).not.toBe(before.invitation_token);

        const days = (new Date(after.expires_at).getTime() - Date.now()) / 86_400_000;
        expect(days, "about seven days from now").toBeGreaterThan(6.9);
        expect(days).toBeLessThan(7.1);
    } finally {
        await admin().from("businesses").delete().eq("id", businessId);
    }
});

test("somebody who is not the owner cannot send it again", async () => {
    const { businessUserId, customerEmail, testPassword } = state();
    const businessId = await seedBusiness(businessUserId);

    try {
        const invitation = await seedInvitation(businessId, businessUserId);

        // A customer, who is nothing to this business at all.
        const stranger = await signedIn(customerEmail, testPassword);
        const { error } = await stranger.rpc("resend_business_invitation", {
            requested_invitation_id: invitation.id,
        });

        expect(error?.message).toMatch(/Only business owners/);

        // And the token is untouched, so the refusal is not partial.
        const { data: still } = await admin()
            .from("business_invitations")
            .select("invitation_token")
            .eq("id", invitation.id)
            .single();

        expect(still!.invitation_token).toBe(invitation.invitation_token);
    } finally {
        await admin().from("businesses").delete().eq("id", businessId);
    }
});

test("an accepted invitation is not sent again", async () => {
    const { businessUserId, businessEmail, testPassword } = state();
    const businessId = await seedBusiness(businessUserId);

    try {
        const invitation = await seedInvitation(businessId, businessUserId, {
            accepted_at: new Date().toISOString(),
        });

        const owner = await signedIn(businessEmail, testPassword);
        const { error } = await owner.rpc("resend_business_invitation", {
            requested_invitation_id: invitation.id,
        });

        expect(error?.message).toMatch(/already been accepted/);
    } finally {
        await admin().from("businesses").delete().eq("id", businessId);
    }
});

test("the ten-an-hour limit counts sending again too", async () => {
    const { businessUserId, businessEmail, testPassword } = state();
    const businessId = await seedBusiness(businessUserId);

    try {
        const invitation = await seedInvitation(businessId, businessUserId);

        // Nine more from this hour, so one more press is the tenth.
        for (let i = 0; i < 9; i += 1) {
            await seedInvitation(businessId, businessUserId);
        }

        const owner = await signedIn(businessEmail, testPassword);
        const { error } = await owner.rpc("resend_business_invitation", {
            requested_invitation_id: invitation.id,
        });

        expect(error?.message, "the limit is the database's, not the page's").toMatch(
            /Invitation limit reached/,
        );
    } finally {
        await admin().from("businesses").delete().eq("id", businessId);
    }
});
