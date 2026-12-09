import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { NewPosterLoading } from "@/components/dashboard-skeletons";
import { CARD_COLOURS, startsAsPlaceColour } from "@/lib/stamp-card-design";
import { loadDesigner } from "../designer-data";
import { NewPoster } from "../new-poster";
import { LAYOUTS } from "../layouts";
import type { OfferChoice, TargetOption } from "../what-its-for";

type PageProps = {
    params: Promise<{ businessId: string }>;
    // Offers, the stamp card and Home all link here with what the
    // poster is for already decided.
    searchParams: Promise<{ for?: string }>;
};

async function NewPosterPage({ params, searchParams }: PageProps) {
    await connection();
    const [{ businessId }, { for: asked }] = await Promise.all([params, searchParams]);
    const data = await loadDesigner(businessId);
    const back = `/business/${businessId}/posters`;

    if (!data.canManage) redirect(back);
    if (data.atFreeLimit) redirect(`${back}?error=limit`);

    const offers: OfferChoice[] = data.offers.map((offer) => ({
        id: offer.id,
        title: offer.title,
        note: null,
        waiting: offer.approval_status !== "approved",
    }));

    const options: TargetOption[] = [
        {
            value: "offer",
            title: "Grab an offer",
            body: "Your live offer, big enough to read from the pavement.",
            ...(offers.length === 0
                ? {
                      blocked: {
                          reason: "You have no live offers yet.",
                          fix: { label: "Drop an offer", href: `/business/${businessId}/offers/new` },
                      },
                  }
                : {}),
        },
        {
            value: "stamp_card",
            title: "Start a stamp card",
            body: data.stampCard
                ? `Gets people collecting. Uses your ${data.stampCard.name}.`
                : "Gets people collecting.",
            ...(data.stampCard
                ? {}
                : {
                      blocked: {
                          reason: "You aren't handing a stamp card out yet.",
                          fix: { label: "Make one", href: `/business/${businessId}/stamp-card` },
                      },
                  }),
        },
        {
            value: "follow",
            title: "Follow your place",
            body: "They hear when you drop something new.",
        },
        {
            value: "business",
            title: "See your page",
            body: "Menu, hours and wifi. Made for tables.",
        },
        {
            value: "review",
            title: "Leave a review",
            body: "Sends happy customers to your Google reviews.",
            ...(data.reviewUrl
                ? {}
                : {
                      blocked: {
                          reason: "Add your Google review link first.",
                          fix: { label: "Add it", href: `/business/${businessId}/page` },
                      },
                  }),
        },
    ];

    const wordsFor: Record<string, { headline: string; detail: string } | undefined> =
        Object.fromEntries(
            data.offers.map((offer) => [
                offer.id,
                { headline: `your offer's own words`, detail: offer.description ?? "" },
            ]),
        );

    // Named only when the page's colour really is one of the eight the
    // poster can use. Otherwise "your place colour" would name a colour
    // the poster is not drawn in.
    const placeColour = startsAsPlaceColour(data.bioAccent ?? null);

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

    const chosenOffer = data.offers[0] ?? null;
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
        <NewPoster
            businessId={businessId}
            options={options}
            offers={offers}
            layoutsFor={LAYOUTS}
            placeColourName={placeColour ? CARD_COLOURS[placeColour].label : null}
            // The colour itself, not just its name. The editor started
            // on lime and said "Using your place colour, Coral"
            // underneath it (L3).
            placeColour={placeColour}
            wordsFor={wordsFor}
            // An offer id or one of the named targets, and only when
            // it is a target this business can actually use.
            asked={
                asked && (asked === "stamp_card" ? Boolean(data.stampCard) : true)
                    ? asked
                    : null
            }
            notLiveYet={!data.isLive}
            preview={preview}
            businessName={data.businessName}
            cardId={data.stampCard?.id ?? null}
            previewCard={previewCard}
            offerWords={Object.fromEntries(
                data.offers.map((one) => [one.id, { discount: one.discount, description: one.description ?? null }]),
            )}
            card={
                data.stampCard
                    ? {
                          stamps_required: data.stampCard.stamps_required,
                          reward: data.stampCard.reward,
                      }
                    : null
            }
        />
    );
}

export default function Page(props: PageProps) {
    return (
        <Suspense fallback={<NewPosterLoading />}>
            <NewPosterPage {...props} />
        </Suspense>
    );
}
