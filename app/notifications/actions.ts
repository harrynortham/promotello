"use server";

import { revalidatePath } from "next/cache";

import { bioAccent } from "@/lib/bio-sections";
import { createClient } from "@/utils/supabase/server";

import { PANEL_ROWS, type PanelRow } from "./panel-rows";

// Marking and deleting, with the person's own session rather than the
// service role: the policies on notifications are what stop anybody
// touching somebody else's, so these don't have to be trusted with it.
// A row that isn't theirs simply matches nothing.
//
// Column grants do the rest: authenticated may update read_at and
// nothing else, so none of this can rewrite what a notification says.

export async function markNotificationRead(id: string) {
    const supabase = await createClient();

    const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .is("read_at", null);

    if (error) {
        console.error("Notifications: failed to mark one as read", error);
        return { ok: false };
    }

    revalidatePath("/notifications");
    return { ok: true };
}

export async function markAllNotificationsRead() {
    const supabase = await createClient();

    const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .is("read_at", null);

    if (error) {
        console.error("Notifications: failed to mark them all as read", error);
        return { ok: false };
    }

    revalidatePath("/notifications");
    return { ok: true };
}

// Permanent, and without a confirmation: a notification is not worth
// one, and there is nothing in it that isn't somewhere else.
export async function deleteNotification(id: string) {
    const supabase = await createClient();

    const { error } = await supabase.from("notifications").delete().eq("id", id);

    if (error) {
        console.error("Notifications: failed to delete one", error);
        return { ok: false };
    }

    revalidatePath("/notifications");
    return { ok: true };
}

// The latest few, for the What's new panel (mockup 229). It opens
// over whatever page somebody is on, so it fetches its own rows
// rather than being handed them by a page that may know nothing
// about notifications.
export async function recentNotifications(): Promise<PanelRow[]> {
    const supabase = await createClient();

    const { data, error } = await supabase
        .from("notifications")
        .select(
            "id, type, title, body, href, read_at, created_at, business_id, businesses ( name, logo_url, bio_accent )",
        )
        .order("created_at", { ascending: false })
        .limit(PANEL_ROWS);

    if (error) throw new Error("Could not read your notifications");

    return (data ?? []).map((row) => {
        const business = Array.isArray(row.businesses) ? row.businesses[0] : row.businesses;

        return {
            id: row.id as string,
            type: row.type as string | null,
            title: row.title as string,
            body: row.body as string | null,
            href: row.href as string | null,
            readAt: row.read_at as string | null,
            createdAt: row.created_at as string,
            businessId: row.business_id as string | null,
            businessName: business?.name ?? null,
            businessLogoUrl: business?.logo_url ?? null,
            businessAccent: bioAccent(business?.bio_accent),
        };
    });
}
