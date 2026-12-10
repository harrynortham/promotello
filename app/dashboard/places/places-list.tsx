"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShopLogo } from "@/components/shop-logo";
import { createClient } from "@/utils/supabase/client";

// The places somebody follows (mockup 78), one row each: who they
// are, where, and whether they want to hear about new offers.
//
// The switch writes business_followers.emails_enabled with the
// customer's own session -- the same row and the same column as the
// list in /account/emails, so turning it off in one place turns it
// off in the other. It saves on tap; there is no Save button to
// forget to press.

export type FollowedPlace = {
    businessId: string;
    name: string;
    handle: string | null;
    area: string | null;
    logoUrl: string | null;
    accent: string;
    newOffer: boolean;
    emailsEnabled: boolean;
};

export function PlacesList({ places }: { places: FollowedPlace[] }) {
    const [emails, setEmails] = useState(() =>
        Object.fromEntries(places.map((place) => [place.businessId, place.emailsEnabled])),
    );
    const [failed, setFailed] = useState<string | null>(null);

    async function tell(place: FollowedPlace, on: boolean) {
        const was = emails[place.businessId];

        // Said straight away, put back if the save does not land.
        setEmails((current) => ({ ...current, [place.businessId]: on }));
        setFailed(null);

        const supabase = createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        const { error } = !user
            ? { error: new Error("Signed out") }
            : await supabase
                  .from("business_followers")
                  .update({ emails_enabled: on })
                  .eq("business_id", place.businessId)
                  .eq("user_id", user.id);

        if (error) {
            setEmails((current) => ({ ...current, [place.businessId]: was }));
            setFailed(place.name);
        }
    }

    return (
        <>
            {failed && (
                <Alert kind="error">
                    <AlertDescription>
                        That didn&rsquo;t save for {failed}. Try the switch again.
                    </AlertDescription>
                </Alert>
            )}

            {/* One under another, the full width of the column.
                222 draws them three across; this is the one place
                the page does not follow it, because you preferred
                the full-width rows. */}
            <ul className="m-0 flex list-none flex-col gap-3 p-0 lg:gap-6">
                {places.map((place) => {
                    const on = emails[place.businessId];

                    return (
                        <li
                            key={place.businessId}
                            className="flex flex-col gap-2.5 rounded-[20px] border-2 border-[#151412] p-3.5"
                        >
                            <Link
                                href={place.handle ? `/@${place.handle}` : "/explore"}
                                className="flex items-center gap-3 text-[#151412] no-underline"
                            >
                                {/* Their own colour, their own initial:
                                    a row of grey circles tells you
                                    nothing about which place is which. */}
                                <ShopLogo
                                    name={place.name}
                                    logoUrl={place.logoUrl}
                                    accent={place.accent}
                                    className="!size-11 !rounded-[50%] !border-2 !border-[#151412] !shadow-none"
                                />

                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="font-heading text-[19px] font-extrabold leading-[1.05]">
                                        {place.name}
                                    </span>

                                    <span className="text-[13px] leading-[normal] text-[#4F4A42]">
                                        {[place.handle ? `@${place.handle}` : null, place.area]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </span>
                                </span>

                                {place.newOffer && (
                                    <span className="flex-none rounded-full bg-[#151412] px-2 py-[3px] text-[11px] font-semibold uppercase leading-[normal] tracking-[1px] text-[#C8F53C]">
                                        New offer
                                    </span>
                                )}
                            </Link>

                            <div className="flex items-center gap-2.5 border-t border-[#CFC8B8] pt-1.5">
                                <span className="flex-1 text-[14px] font-semibold leading-[normal]">
                                    Tell me about new offers
                                </span>

                                {/* 56 by 30 in a 44-high press. The
                                    mockup draws the on state only; off
                                    keeps the border and takes the
                                    page's cream, so the two read as
                                    one switch rather than two colours. */}
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={on}
                                    aria-label={`Tell me about new offers from ${place.name}`}
                                    onClick={() => tell(place, !on)}
                                    className="h-11 w-14 flex-none py-[7px]"
                                >
                                    <span
                                        className={`relative block h-[30px] w-14 rounded-full border-2 border-[#151412] ${
                                            on ? "bg-[#C8F53C]" : "bg-brand-paper"
                                        }`}
                                    >
                                        <span
                                            className={`absolute top-0.5 size-[22px] rounded-[50%] bg-[#151412] ${
                                                on ? "left-[28px]" : "left-0.5"
                                            }`}
                                        />
                                    </span>
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ul>

            {/* Centred under a single column, left under a grid of
                three: 222 leaves it where the text starts. */}
            <p className="m-0 text-center text-[14px] leading-[normal] text-[#4F4A42] lg:text-left">
                To stop following a place, open its page and tap Following.
            </p>
        </>
    );
}
