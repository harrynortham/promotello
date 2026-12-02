import { permanentRedirect } from "next/navigation";

// A single voucher, whose address goes into the email that tells
// somebody they have one.
export default async function Moved({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;

    permanentRedirect(`/dashboard/offers/${id}`);
}
