import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { deleteQrCode } from "../../actions";
import { PosterActionLoading } from "@/components/dashboard-skeletons";
import { loadPoster } from "../poster-data";

// Mockup 104. Every sentence here is checked against what the code
// actually does:
//
// - "leaves your list"         archived_at is set and the list filters on it
// - "stops counting towards your plan"  the plan count filters archived_at
// - "its scans stay in your numbers"    qr_scans is untouched
// - "the same code works again"         restore clears archived_at only
// - what a scan opens while it is down  record_qr_scan sends it to the
//   business page with ?ended=poster, which components/scanned-note.tsx
//   answers with "That poster is out of date."

type PageProps = { params: Promise<{ businessId: string; codeId: string }> };

async function TakeItDownPage({ params }: PageProps) {
    await connection();
    const { businessId, codeId } = await params;
    const poster = await loadPoster(businessId, codeId);

    if (!poster) notFound();
    if (!poster.canManage) redirect(`/business/${businessId}/posters`);

    const base = `/business/${businessId}/posters`;

    return (
        <div className="flex max-w-[640px] flex-col gap-6 text-brand-paper">
            <Link
                href={base}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-semibold no-underline"
            >
                ‹ QR posters
            </Link>

            <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                Take &ldquo;{poster.label}&rdquo; down?
            </h1>

            <p className="m-0 text-[17px] text-[#D9D4C8]">
                Do this when the poster is off the wall for good.
            </p>

            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-[15px] leading-[1.5] text-[#D9D4C8]">
                <li>It leaves your list and stops counting towards your plan.</li>
                <li>
                    Its {poster.scansAllTime} {poster.scansAllTime === 1 ? "scan stays" : "scans stay"} in
                    your numbers.
                </li>
                <li>
                    You can bring it back whenever you like, and the same code works
                    again.
                </li>
                <li>
                    Until then, anyone scanning it lands on your page, and is told the
                    poster is out of date and shown what you have on now.
                </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                <form action={deleteQrCode}>
                    <input type="hidden" name="businessId" value={businessId} />
                    <input type="hidden" name="codeId" value={codeId} />
                    <button
                        type="submit"
                        className="min-h-[52px] rounded-full bg-brand-accent px-[26px] font-heading text-base font-extrabold text-[#151412]"
                    >
                        Take it down
                    </button>
                </form>

                <Link
                    href={base}
                    className="inline-flex min-h-[52px] items-center rounded-full border-2 border-[#4A463F] px-[26px] text-[15px] font-semibold no-underline"
                >
                    Keep it up
                </Link>
            </div>
        </div>
    );
}

export default function Page(props: PageProps) {
    return (
        <Suspense fallback={<PosterActionLoading rows={4} />}>
            <TakeItDownPage {...props} />
        </Suspense>
    );
}
