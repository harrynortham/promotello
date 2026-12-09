import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { QrPoster } from "@/components/qr-poster";
import { qrLink, qrSvg } from "@/lib/qr";
import { posterAtWidth, posterSize } from "@/lib/poster-sizes";
import { requestOrigin } from "@/lib/request-origin";
import { loadDesigner } from "../../designer-data";
import { suggestedWords } from "../../suggested-words";
import { PrintIt } from "../../print-it";
import { PosterActionLoading } from "@/components/dashboard-skeletons";
import { loadPoster } from "../poster-data";

// Mockup 102, reached again from the list: "Print it again".

type PageProps = {
    params: Promise<{ businessId: string; codeId: string }>;
    searchParams: Promise<{ size?: string; created?: string }>;
};

async function PrintItAgainPage({ params, searchParams }: PageProps) {
    await connection();
    const [{ businessId, codeId }, { size, created }] = await Promise.all([params, searchParams]);
    const [poster, data, origin] = await Promise.all([
        loadPoster(businessId, codeId),
        loadDesigner(businessId),
        requestOrigin(),
    ]);

    if (!poster) notFound();

    const target = poster.offer_id
        ? "offer"
        : poster.stamp_card_program_id
            ? "stamp_card"
            : poster.follows
                ? "follow"
                : poster.reviews
                    ? "review"
                    : "business";

    const offer = data.offers.find((one: { id: string }) => one.id === poster.offer_id) ?? null;
    const words = suggestedWords({
        target,
        businessName: data.businessName,
        offerTitle: offer?.discount ?? null,
        card: data.stampCard,
    });

    // The sheet itself, drawn by the same component that prints it.
    const sheet = (
        <div className="w-[320px] overflow-hidden rounded-xl">
            <QrPoster
                businessName={data.businessName}
                place={data.place}
                logoUrl={data.logoUrl}
                offer={offer ? { discount: offer.discount, description: offer.description ?? null } : null}
                card={
                    // The card this code opens, which the stamp
                    // layouts draw. Hard-coded null, so the sheet that
                    // printed had no card on it and fell back to the
                    // business-page wording -- a different poster from
                    // the one step 2 previewed (M5).
                    target === "stamp_card" && data.stampCard
                        ? {
                              stampsRequired: data.stampCard.stamps_required,
                              reward: data.stampCard.reward,
                              terms: data.stampCard.terms,
                              colour: data.stampCard.card_colour,
                              header: data.stampCard.card_header,
                              accent: data.stampCard.card_accent,
                              stampIcon: data.stampCard.stamp_icon,
                          }
                        : null
                }
                qrMarkup={await qrSvg(qrLink(origin, poster.code as string))}
                link={qrLink(origin, poster.code as string)}
                promises={data.promises}
                colour={poster.poster_colour ?? "lime"}
                eyebrow={poster.poster_eyebrow ?? undefined}
                headline={poster.poster_headline ?? undefined}
                detail={poster.poster_description ?? undefined}
                eyebrowFallback={words.eyebrow}
                headlineFallback={words.headline}
                                layout={poster.poster_layout ?? "classic"}
                {...posterAtWidth(320)}
            />
        </div>
    );

    return (
        <PrintIt
            name={poster.label}
            codeId={codeId}
            businessId={businessId}
            size={posterSize(size ?? poster.poster_size).value}
            justMade={created === "1"}
            sheet={sheet}
        />
    );
}

export default function Page(props: PageProps) {
    return (
        <Suspense fallback={<PosterActionLoading rows={3} />}>
            <PrintItAgainPage {...props} />
        </Suspense>
    );
}
