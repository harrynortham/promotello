import { cardColourName, CARD_COLOURS, CUSTOM_COLOUR } from "@/lib/stamp-card-design";

// The small coloured tile on the stamp card page
// (docs/restyle/mockups/94-dashboard-stamp-card-home.html).
//
// Not components/stamp-card.tsx. That one is a customer's card --
// their stamps, their code, their QR. This is the shape of the
// deal: the name, how many stamps fill it, and that many circles.
// A business looking at its own cards is not looking at anybody's
// progress.

export function CardTile({
    name,
    stampsRequired,
    reward,
    colour,
    header,
    accent,
    filled = 0,
}: {
    name: string;
    stampsRequired: number;
    reward: string;
    colour: string | null;
    header?: string | null;
    accent?: string | null;
    /** How many circles are inked, for the look of it. */
    filled?: number;
}) {
    const custom = colour === CUSTOM_COLOUR && header;
    const background = custom ? header : CARD_COLOURS[cardColourName(colour)].header;
    const ink = custom && accent ? accent : "#151412";

    // Four across, as the mockup draws eight; a six-stamp card gets
    // three, so the rows stay even rather than leaving one adrift.
    const columns = stampsRequired % 4 === 0 ? 4 : stampsRequired % 3 === 0 ? 3 : 4;

    return (
        <div
            aria-label={`${name}: ${reward}`}
            className="box-border w-full rounded-2xl p-5"
            style={{ background, color: ink }}
        >
            <div className="flex items-baseline justify-between gap-2">
                <span className="font-heading text-[20px] font-extrabold leading-[1.05]">{name}</span>
                <span className="text-[12px] font-semibold uppercase tracking-[1px]">
                    {stampsRequired} stamps
                </span>
            </div>

            <div
                className="mt-4 grid gap-2"
                style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
            >
                {Array.from({ length: stampsRequired }, (_, i) => (
                    <span
                        key={i}
                        className="box-border aspect-square rounded-full border-[3px]"
                        style={{
                            borderColor: ink,
                            background: i < filled ? ink : "transparent",
                        }}
                    />
                ))}
            </div>
        </div>
    );
}
