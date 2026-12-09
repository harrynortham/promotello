import { FiCheck, FiCoffee, FiGift, FiHeart, FiScissors, FiShoppingBag, FiStar } from "react-icons/fi";
import type { IconType } from "react-icons";

import { CARD_INK, CARD_RING_TEXT, CARD_STAMPS, cardColourOf } from "@/lib/card-design";

// The row of stamps on a stamp card (mockup 214): five to a row,
// filled in the place's colour with the place's own icon, empty with a
// ring, and the last empty one says Free.
//
// A piece of the card rather than a component of its own, and here
// because two things draw a row without a whole card round it: the
// invitation on a business's page, and the pictures of the product on
// the marketing pages. They had their own copy, which is how the
// filled stamp came to be an ink circle in one place and the place's
// colour in another.

const ICONS: Record<string, IconType> = {
    check: FiCheck,
    star: FiStar,
    heart: FiHeart,
    coffee: FiCoffee,
    gift: FiGift,
    scissors: FiScissors,
    bag: FiShoppingBag,
};

export function Stamps({
    collected,
    required,
    colour,
    icon,
    landedAt,
}: {
    collected: number;
    required: number;
    // One of the eight by name, or a place's own hex.
    colour?: string | null;
    icon?: string | null;
    // The stamp just added, so it lands instead of appearing between
    // one render and the next.
    landedAt?: number;
}) {
    const filled = cardColourOf(colour);
    const Icon = ICONS[icon ?? "check"] ?? FiCheck;

    return (
        <span
            role="img"
            aria-label={`${Math.min(collected, required)} of ${required} stamps`}
            style={{
                display: "grid",
                gridTemplateColumns: `repeat(${CARD_STAMPS.perRow}, minmax(0, 1fr))`,
                gap: CARD_STAMPS.gap,
            }}
        >
            {Array.from({ length: required }, (_, slot) => {
                const done = slot < collected;

                return (
                    <span
                        key={slot}
                        style={{
                            aspectRatio: 1,
                            borderRadius: "50%",
                            boxSizing: "border-box",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transition: "transform 500ms",
                            transform: slot === landedAt ? "scale(1.1)" : "scale(1)",
                            ...(done
                                ? { background: filled }
                                : {
                                      border: CARD_STAMPS.ring,
                                      fontSize: CARD_STAMPS.freeFontSize,
                                      fontWeight: 600,
                                      color: CARD_RING_TEXT,
                                  }),
                        }}
                    >
                        {done ? (
                            <Icon
                                aria-hidden="true"
                                style={{ width: CARD_STAMPS.icon, height: CARD_STAMPS.icon }}
                                stroke={CARD_INK}
                                strokeWidth={2.6}
                            />
                        ) : slot === required - 1 ? (
                            "Free"
                        ) : null}
                    </span>
                );
            })}
        </span>
    );
}
