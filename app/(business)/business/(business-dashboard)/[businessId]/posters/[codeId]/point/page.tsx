import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { todayInUk } from "@/lib/qr-target";
import { pointQrCode } from "../../actions";
import { PosterActionLoading } from "@/components/dashboard-skeletons";
import { loadPoster } from "../poster-data";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// Mockup 103. The poster stays where it is; only what opens changes.

type PageProps = { params: Promise<{ businessId: string; codeId: string }> };

const ROW = "flex items-start gap-3.5 rounded-[20px] bg-[#24221F] p-4";

async function PointItPage({ params }: PageProps) {
    await connection();
    const { businessId, codeId } = await params;
    const poster = await loadPoster(businessId, codeId);

    if (!poster) notFound();
    if (!poster.canManage) redirect(`/business/${businessId}/posters`);

    const supabase = await createClient();
    const today = todayInUk();

    const [{ data: offers }, { data: cards }, { data: business }] = await Promise.all([
        supabase
            .from("offers")
            .select("id, title, expires_at, starts_at")
            .eq("business_id", businessId)
            .eq("approval_status", "approved")
            .is("plan_paused_at", null)
            .or(`expires_at.is.null,expires_at.gte.${today}`)
            .order("starts_at", { ascending: true }),
        supabase
            .from("stamp_card_programs")
            .select("id, name")
            .eq("business_id", businessId)
            .eq("is_active", true)
            .is("closed_at", null),
        supabase
            .from("businesses")
            .select("google_review_url")
            .eq("id", businessId)
            .maybeSingle(),
    ]);

    const base = `/business/${businessId}/posters`;
    const card = cards?.[0] ?? null;
    const reviewReady = Boolean(business?.google_review_url);
    const current = poster.offer_id
        ? poster.offer_id
        : poster.stamp_card_program_id
            ? "stamp_card"
            : poster.follows
                ? "follow"
                : poster.reviews
                    ? "review"
                    : "business";

    return (
        <div className="flex max-w-[720px] flex-col gap-6 text-brand-paper">
            <Link
                href={base}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start text-[15px] font-semibold no-underline"
            >
                ‹ QR posters
            </Link>

            <div className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                    Point &ldquo;{poster.label}&rdquo; somewhere else
                </h1>
                <p className="m-0 text-[17px] text-[#D9D4C8]">
                    The poster stays where it is. Only what opens when someone scans
                    it changes.
                </p>
            </div>

            <form action={pointQrCode} className="flex flex-col gap-4">
                <input type="hidden" name="businessId" value={businessId} />
                <input type="hidden" name="codeId" value={codeId} />
                {card && <input type="hidden" name="stampCardProgramId" value={card.id} />}

                <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
                    <legend className="mb-2 p-0 text-[14px] font-semibold">
                        Scanning it opens
                    </legend>

                    <label className={ROW}>
                        <input
                            type="radio"
                            name="target"
                            value="business"
                            defaultChecked={current === "business"}
                            className="mt-1 size-5 accent-[#C8F53C]"
                        />
                        <span className="flex flex-col gap-1">
                            <span className="font-heading text-[18px] font-extrabold">Your page</span>
                            <span className="text-[15px] text-[#A8A39A]">
                                Menu, hours and everything else
                            </span>
                        </span>
                    </label>

                    {(offers ?? []).map((offer) => (
                        <label key={offer.id} className={ROW}>
                            <input
                                type="radio"
                                name="target"
                                value={offer.id}
                                defaultChecked={current === offer.id}
                                className="mt-1 size-5 accent-[#C8F53C]"
                            />
                            <span className="flex flex-col gap-1">
                                <span className="font-heading text-[18px] font-extrabold">
                                    Offer: {offer.title}
                                </span>
                                <span className="text-[15px] text-[#A8A39A]">
                                    {whenOffer(offer, today)}
                                </span>
                            </span>
                        </label>
                    ))}

                    {card && (
                        <label className={ROW}>
                            <input
                                type="radio"
                                name="target"
                                value="stamp_card"
                                defaultChecked={current === "stamp_card"}
                                className="mt-1 size-5 accent-[#C8F53C]"
                            />
                            <span className="flex flex-col gap-1">
                                <span className="font-heading text-[18px] font-extrabold">
                                    Your stamp card
                                </span>
                                <span className="text-[15px] text-[#A8A39A]">{card.name}</span>
                            </span>
                        </label>
                    )}

                    <label className={ROW}>
                        <input
                            type="radio"
                            name="target"
                            value="follow"
                            defaultChecked={current === "follow"}
                            className="mt-1 size-5 accent-[#C8F53C]"
                        />
                        <span className="flex flex-col gap-1">
                            <span className="font-heading text-[18px] font-extrabold">
                                Follow your place
                            </span>
                            <span className="text-[15px] text-[#A8A39A]">
                                They hear when you drop something new
                            </span>
                        </span>
                    </label>

                    <label className={`${ROW} ${reviewReady ? "" : "opacity-60"}`}>
                        <input
                            type="radio"
                            name="target"
                            value="review"
                            disabled={!reviewReady}
                            defaultChecked={current === "review"}
                            className="mt-1 size-5 accent-[#C8F53C]"
                        />
                        <span className="flex flex-col gap-1">
                            <span className="font-heading text-[18px] font-extrabold">
                                Leave a review
                            </span>
                            <span className="text-[15px] text-[#A8A39A]">
                                {reviewReady
                                    ? "Sends happy customers to your Google reviews"
                                    : "Add your Google review link first"}
                            </span>
                            {!reviewReady && (
                                <Link
                                    href={`/business/${businessId}/page`}
                                    className="mt-1 w-fit rounded-full bg-brand-accent px-3 py-1.5 font-heading text-[13px] font-extrabold text-[#151412] no-underline"
                                >
                                    Add it
                                </Link>
                            )}
                        </span>
                    </label>
                </fieldset>

                <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                    <button
                        type="submit"
                        className="min-h-[52px] rounded-full bg-brand-accent px-[26px] font-heading text-base font-extrabold text-[#151412]"
                    >
                        Save
                    </button>
                    <Link
                        href={base}
                        className="inline-flex min-h-[52px] items-center rounded-full border-2 border-[#4A463F] px-[26px] text-[15px] font-semibold no-underline"
                    >
                        Cancel
                    </Link>
                </div>
            </form>

            <section className="flex flex-col gap-3 rounded-[24px] bg-[#24221F] p-6">
                <h2 className="m-0 font-heading text-[20px] font-extrabold">Nothing to reprint.</h2>
                <p className="m-0 text-[15px] leading-[1.5] text-[#D9D4C8]">
                    The code on the paper never changes. It works the moment you save.
                </p>

                <h2 className="m-0 mt-2 font-heading text-[20px] font-extrabold">
                    When an offer ends
                </h2>
                {/* record_qr_scan sends a scan of a poster whose offer has
                    finished to the business page with ?ended=offer, and
                    components/scanned-note.tsx tells them there. */}
                <p className="m-0 text-[15px] leading-[1.5] text-[#D9D4C8]">
                    A poster pointing at it opens your page instead, and whoever
                    scanned it is told the offer has finished and shown what you have
                    on now. It keeps doing that until you point it somewhere new, and
                    your list says so on the poster&apos;s row.
                </p>
            </section>
        </div>
    );
}

function whenOffer(offer: { expires_at: string | null; starts_at: string | null }, today: string) {
    if (offer.starts_at && offer.starts_at > today) {
        return `Starts ${new Date(offer.starts_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: DEFAULT_TIME_ZONE })}`;
    }

    if (offer.expires_at) {
        return `Live until ${new Date(offer.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: DEFAULT_TIME_ZONE })}`;
    }

    return "Live now";
}

export default function Page(props: PageProps) {
    return (
        <Suspense fallback={<PosterActionLoading rows={5} />}>
            <PointItPage {...props} />
        </Suspense>
    );
}
