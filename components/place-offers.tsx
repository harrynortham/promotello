"use client";

import Link from "next/link";
import { useState } from "react";

import { OfferCard } from "@/components/cards/offer-card";
import { Button } from "@/components/ui/button";

// The offers on a place's page, as the small rows (230, 231, 232).
//
// Three show, and the rest open in place: a page with five offers on
// it is a wall, and a new page to see the other two is a trip nobody
// takes. Client-side because that is the only state on an otherwise
// server-rendered page.

export const OFFERS_SHOWN = 3;

export type PlaceOfferRow = {
    id: string;
    status: string;
    headline: string;
    line: string | null;
    state: "on" | "grabbed" | "used" | "ended";
    action: { label: string; href: string } | null;
};

export function PlaceOffers({
    offers,
    colour,
    placeName,
    initials,
}: {
    offers: PlaceOfferRow[];
    colour: string;
    placeName: string;
    initials: string;
}) {
    const [all, setAll] = useState(false);
    const shown = all ? offers : offers.slice(0, OFFERS_SHOWN);
    const more = offers.length - OFFERS_SHOWN;

    return (
        <>
            {shown.map((offer) => (
                <OfferCard
                    key={offer.id}
                    size="small"
                    use="place"
                    state={offer.state}
                    colour={colour}
                    place={{ name: placeName, initials }}
                    status={offer.status}
                    headline={offer.headline}
                    line={offer.line}
                    action={
                        offer.action ? (
                            <Button
                                render={<Link href={offer.action.href} />}
                                nativeButton={false}
                                variant="ink"
                                size="sm"
                                block
                            >
                                {offer.action.label}
                            </Button>
                        ) : undefined
                    }
                />
            ))}

            {!all && more > 0 && (
                <Button variant="outline" size="sm" className="w-fit" onClick={() => setAll(true)}>
                    Show {more} more {more === 1 ? "offer" : "offers"}
                </Button>
            )}
        </>
    );
}
