import { permanentRedirect } from "next/navigation";

// The page is called "How it's going" and lives at that address now.
//
// This stays because the monthly report email has been putting
// /analytics in people's inboxes since it was built, and those links
// outlive the rename. The query is carried over so a link to a
// particular period still opens on it.
export default async function AnalyticsMoved({
    params,
    searchParams,
}: {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { businessId } = await params;
    const query = new URLSearchParams();

    for (const [key, value] of Object.entries(await searchParams)) {
        if (typeof value === "string") query.set(key, value);
    }

    const text = query.toString();

    permanentRedirect(`/business/${businessId}/how-its-going${text ? `?${text}` : ""}`);
}
