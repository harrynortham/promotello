import Link from "next/link";
import type { ReactNode } from "react";

import { ShopLogo } from "@/components/shop-logo";

// One place somebody follows, drawn the same on both screens that
// list them: a bordered box with their logo in their own colour,
// their name, @handle and area, and the "New offer" label when there
// is one to take.
//
// What goes under the rule is the page's: the Places page puts the
// email switch there (78), the home puts one line of what is latest
// there (227). The box, the border, the logo and the label are the
// same in both, which is why they are here rather than in each.

export type PlaceRow = {
    businessId: string;
    name: string;
    handle: string | null;
    area: string | null;
    logoUrl: string | null;
    accent: string;
    newOffer: boolean;
};

export function PlaceRowBox({ place, foot }: { place: PlaceRow; foot?: ReactNode }) {
    return (
        <li className="flex flex-col gap-2.5 rounded-[20px] border-2 border-[#151412] p-3.5">
            <Link
                href={place.handle ? `/@${place.handle}` : "/explore"}
                className="flex items-center gap-3 text-[#151412] no-underline"
            >
                {/* Their own colour, their own initial: a row of grey
                    circles tells you nothing about which place is
                    which. */}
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

            {foot}
        </li>
    );
}

// The line the home puts under the rule (227): what is latest at
// this place.
export function PlaceNews({ children }: { children: ReactNode }) {
    return (
        <span className="border-t border-[#CFC8B8] pt-2.5 text-[14.5px] leading-[1.4]">
            {children}
        </span>
    );
}
