import { OfferCard } from "@/components/cards/offer-card";
import { StampCard } from "@/components/cards/stamp-card";

// The two pictures on /me (mockups 196 to 199).
//
// Both are the one card design (214), used as a picture: the logo and
// the name in the band, nothing to press, and the stub is words. They
// were drawn here, in this file's own copy of the card; they are the
// card itself now, so a change to it arrives here too.
//
// Each leans a couple of degrees, opposite ways, on a wrapper of its
// own rather than on the card -- the card is what the container query
// measures, and a rotated box measures wrong. The padding round the
// pair keeps the leaning corners off the edge of the screen
// (docs/restyle/DESIGN.md, Tilts).
//
// The pair stop growing at 400px, the width the desktop mockup gives
// them, and stand side by side once two of them and the gap fit across
// the page -- 850px. The mockups draw 390 and 1280 and nothing
// between, where the cards were 994px wide.
//
// Decoration: aria-hidden, nothing focusable, out of the tab order.
export function MePictures() {
    return (
        <div
            aria-hidden="true"
            className="mx-auto box-border flex w-full max-w-[400px] flex-col gap-[18px] px-[10px] py-[6px] min-[850px]:max-lg:max-w-[818px] min-[850px]:max-lg:flex-row lg:px-[6px] lg:py-[8px]"
        >
            <div className="min-w-0 min-[850px]:max-lg:flex-1" style={{ transform: "rotate(-2deg)" }}>
                <StampCard
                    colour="mint"
                    place={{ name: "Sharp Barbers", initials: "S" }}
                    icon="scissors"
                    headline="One more and your next cut is half price"
                    line="4 of 5 stamps"
                    stamps={4}
                    required={5}
                />
            </div>

            <div className="min-w-0 min-[850px]:max-lg:flex-1" style={{ transform: "rotate(2deg)" }}>
                <OfferCard
                    colour="tangerine"
                    place={{ name: "Odd Sock Coffee", initials: "OS" }}
                    headline="Free flat white with any breakfast"
                    line="Pop in before 11, weekdays."
                    code="P5WV6U"
                />
            </div>
        </div>
    );
}
