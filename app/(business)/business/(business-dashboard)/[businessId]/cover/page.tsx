import { redirect } from "next/navigation";

type PageProps = { params: Promise<{ businessId: string }> };

// The cover used to be uploaded here, on its own, separately from the
// photos. It is the first photo now (20270415090000), so there is
// nothing to do on this page and one fewer picture to think about.
//
// A redirect rather than a deletion: this address is in sent emails,
// in the setup checklist's own history and in whatever anybody
// bookmarked, and all of them meant "the picture on my page", which
// is what Photos is.
export default async function BusinessCoverPage({ params }: PageProps) {
    const { businessId } = await params;

    redirect(`/business/${businessId}/photos`);
}
