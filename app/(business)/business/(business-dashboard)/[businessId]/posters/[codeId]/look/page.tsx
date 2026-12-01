import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { loadDesigner } from "../../designer-data";
import { ChangeTheLook } from "../../change-the-look";
import { NewPosterLoading } from "@/components/dashboard-skeletons";
import { loadPoster } from "../poster-data";
import { suggestedWords } from "../../suggested-words";
import { LAYOUTS } from "../../layouts";

// Mockup 101 again, for a poster that already exists.

type PageProps = { params: Promise<{ businessId: string; codeId: string }> };

async function ChangeTheLookPage({ params }: PageProps) {
    await connection();
    const { businessId, codeId } = await params;
    const [poster, data] = await Promise.all([
        loadPoster(businessId, codeId),
        loadDesigner(businessId),
    ]);

    if (!poster) notFound();
    if (!poster.canManage) redirect(`/business/${businessId}/posters`);

    const target = poster.offer_id
        ? "offer"
        : poster.stamp_card_program_id
            ? "stamp_card"
            : poster.follows
                ? "follow"
                : poster.reviews
                    ? "review"
                    : "business";


    // Everything the fields do not change, built once on the server.
    const previewCard = data.stampCard
        ? {
              stampsRequired: data.stampCard.stamps_required,
              reward: data.stampCard.reward,
              terms: data.stampCard.terms,
              colour: data.stampCard.card_colour,
              header: data.stampCard.card_header,
              accent: data.stampCard.card_accent,
              stampIcon: data.stampCard.stamp_icon,
          }
        : null;

    const chosenOffer = data.offers.find((one) => one.id === poster.offer_id) ?? null;
    const preview = {
        businessName: data.businessName,
        place: data.place,
        logoUrl: data.logoUrl,
        offer: chosenOffer
            ? { discount: chosenOffer.discount, description: chosenOffer.description ?? null }
            : null,
        card: data.stampCard
            ? {
                  stampsRequired: data.stampCard.stamps_required,
                  reward: data.stampCard.reward,
                  terms: data.stampCard.terms,
                  colour: data.stampCard.card_colour,
                  header: data.stampCard.card_header,
                  accent: data.stampCard.card_accent,
                  stampIcon: data.stampCard.stamp_icon,
              }
            : null,
        qrMarkup: data.previewSvg,
        link: data.previewLink,
        promises: data.promises,
    };

    return (
        <ChangeTheLook
            businessId={businessId}
            codeId={codeId}
            layouts={LAYOUTS[target] ?? LAYOUTS.business}
            bioAccent={data.bioAccent}
            preview={preview}
            previewCard={target === "stamp_card" ? previewCard : null}
            previewOffer={
                chosenOffer
                    ? { discount: chosenOffer.discount, description: chosenOffer.description ?? null }
                    : null
            }
            suggested={suggestedWords({
                target,
                businessName: data.businessName,
                offerTitle: chosenOffer?.discount ?? null,
                card: data.stampCard
                    ? {
                          stamps_required: data.stampCard.stamps_required,
                          reward: data.stampCard.reward,
                      }
                    : null,
            })}
            poster={{
                label: poster.label,
                eyebrow: poster.poster_eyebrow ?? "",
                headline: poster.poster_headline ?? "",
                detail: poster.poster_description ?? "",
                layout: poster.poster_layout ?? "classic",
                colour: poster.poster_colour ?? "lime",
                size: poster.poster_size ?? "a4",
                header: poster.poster_header,
                accent: poster.poster_accent,
            }}
        />
    );
}

export default function Page(props: PageProps) {
    return (
        <Suspense fallback={<NewPosterLoading  />}>
            <ChangeTheLookPage {...props} />
        </Suspense>
    );
}
