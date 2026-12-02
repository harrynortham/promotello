import { FiCheck, FiCoffee, FiGift, FiHeart, FiScissors, FiShoppingBag, FiStar } from "react-icons/fi";

import {
    cardTheme,
    readableInk,
    stampIcon,
    type StampIcon,
} from "@/lib/stamp-card-design";

const icons: Record<StampIcon, typeof FiCheck> = {
    check: FiCheck,
    star: FiStar,
    heart: FiHeart,
    coffee: FiCoffee,
    gift: FiGift,
    scissors: FiScissors,
    bag: FiShoppingBag,
};

// A stamp card: one circle per stamp, the last one marked as the reward.
// Extra stamps beyond a full card (an unclaimed reward plus progress on
// the next) show as a full card.
export function StampCardStamps({
    stamps,
    required,
    size = "md",
    colour,
    header,
    accent: customAccent,
    icon: chosenIcon,
    landedAt,
    balanced = false,
}: {
    stamps: number;
    required: number;
    size?: "xs" | "sm" | "md" | "lg";
    // The business's chosen look; both fall back to the original card.
    colour?: string | null;
    icon?: string | null;
    // Their own two colours, where colour is "custom".
    header?: string | null;
    accent?: string | null;
    // The stamp just added, which lands with a bounce instead of
    // appearing between one render and the next.
    landedAt?: number;
    // Even rows instead of eight-then-the-rest. Only the narrow card on
    // a preview page asks for it: everywhere else the row of eight is
    // the established look and changing it would move a card thousands
    // of people have already seen.
    balanced?: boolean;
}) {
    const filled = Math.min(stamps, required);
    const accent = cardTheme({ colour, header, accent: customAccent }).stamp;
    // The tick sits on the stamp, and a business's own colour might be
    // a yellow that white disappears into.
    const stampInk = readableInk(accent);
    const StampIconComponent = icons[stampIcon(chosenIcon)];
    // xs is for a card inside a phone frame on a preview page,
    // where sm still made the stamps the loudest thing on it.
    const widest = { xs: 20, sm: 28, md: 40, lg: 48 }[size];
    const icon = { xs: "size-2.5", sm: "size-3.5", md: "size-5", lg: "size-6" }[size];

    // Five to a row, left aligned, filling the row, wrapping to a
    // second (mockups 132 and 133, redrawn 2 December 2026). It used
    // to be eight, balanced across however many rows that took, which
    // drew small circles that never reached the card's edge.
    //
    // A row of five fills the width whether the card needs five, six
    // or ten, and a card of six gets five and one rather than three
    // and three -- which is what the drawing shows.
    const columns = Math.min(required, 5);

    return (
        <div
            // Packed from the left, so the row starts where the words
            // above it start. On a card the columns fill the width and
            // it makes no odds; anywhere wider than the row, centring
            // floated the stamps away from everything else.
            className="grid justify-start gap-2.5"
            style={{
                // The columns stretch to fill the row. A fixed width
                // left the rest of the card empty beside them, which
                // is what the old drawings showed and the new ones
                // do not.
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
            role="img"
            aria-label={`${filled} of ${required} stamps collected`}
        >
            {Array.from({ length: required }, (_, index) => {
                const isFilled = index < filled;
                const isReward = index === required - 1;

                return (
                    <span
                        key={index}
                        style={
                            isFilled
                                ? { borderColor: accent, backgroundColor: accent, color: stampInk }
                                : isReward
                                    ? { borderColor: `${accent}80`, backgroundColor: `${accent}0d`, color: accent }
                                    : undefined
                        }
                        className={`flex aspect-square w-full items-center justify-center rounded-full border-2 transition duration-500 ${
                            index === landedAt ? "scale-110" : "scale-100"
                        } ${isFilled
                            ? ""
                            : isReward
                                ? "border-dashed text-[#6B665E]"
                                // No fill: an empty stamp is the dotted
                                // outline of one, on a white card or on
                                // a dark panel alike.
                                : "border-dashed border-brand-ink/20 text-transparent"
                            }`}
                    >
                        {isReward && !isFilled ? (
                            // The last one says what it is for, which
                            // is what the redrawn mockups show in
                            // place of a gift icon nobody read as
                            // "this is the free one".
                            <span className="text-[12px] font-semibold leading-none text-[#6B665E]">
                                Free
                            </span>
                        ) : isReward ? (
                            <FiGift aria-hidden="true" className={icon} />
                        ) : (
                            <StampIconComponent aria-hidden="true" className={icon} />
                        )}
                    </span>
                );
            })}
        </div>
    );
}
