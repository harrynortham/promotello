import { redirect } from "next/navigation";

// The switches are on the settings page itself now
// (docs/restyle/mockups/74), one row each. This address is in old
// emails and old bookmarks, so it keeps working and lands where the
// switches went rather than 404ing.
export default async function BusinessNotificationSettingsPage({
    params,
}: {
    params: Promise<{ businessId: string }>;
}) {
    const { businessId } = await params;

    redirect(`/business/${businessId}/settings`);
}
