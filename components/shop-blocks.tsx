import Link from "next/link";

import { Pill } from "@/components/brand-shapes";
import { formatHour, WEEK, type HoursRow } from "@/lib/business-hours";

// The blocks a shop page is made of, below the links
// (docs/restyle/mockups/05-shop-page-example.html).

function Panel({ children }: { children: React.ReactNode }) {
    return <section className="rounded-[22px] bg-[#E8E2D3] p-6">{children}</section>;
}

function Heading({ children }: { children: React.ReactNode }) {
    return <h2 className="font-heading text-[22px] font-extrabold tracking-tight">{children}</h2>;
}

// The stamp card, as it looks to somebody who has not got one yet.
//
// Collected stamps are filled ink circles, each tilted a little, the
// way a real stamp lands; the rest are dashed outlines. Four across,
// which is what the mockup draws and what keeps eight on one line of
// sight on a phone.
export function StampCardBlock({
    required,
    collected = 0,
    reward,
    href,
    accent,
    onAccentInk,
    closedToNewMembers = false,
}: {
    required: number;
    collected?: number;
    reward: string;
    href: string;
    accent: string;
    onAccentInk: string;
    // The business has dropped to Free, so the card keeps the people on
    // it and takes nobody new. Said out loud: a card with no way in and
    // no reason given is worse than one that explains itself, and the
    // poster for it is still in the window.
    closedToNewMembers?: boolean;
}) {
    const left = Math.max(required - collected, 0);
    const lowerReward = reward.charAt(0).toLowerCase() + reward.slice(1);

    // Words before numbers, and said as somebody would say it.
    const line =
        left === 0
            ? `That's it — ${lowerReward} is yours.`
            : `${left} more and ${left === 1 ? "the next one" : "it"}'s on the house: ${lowerReward}.`;

    // Nothing to join, so nothing that looks like a way in.
    const shut = closedToNewMembers && collected === 0;

    // Fixed tilts rather than random ones, so the page does not change
    // between renders and the server and the browser agree.
    const tilts = [-8, 5, -3, 9, -6, 4, -9, 7, -4, 6];

    return (
        <Panel>
            <div className="flex flex-col gap-1">
                <Heading>Your stamp card</Heading>
                <p className="text-[15px] leading-6 text-brand-ink/70">{line}</p>
            </div>

            <div
                role="img"
                aria-label={`${collected} of ${required} stamps collected`}
                className="mt-4 grid grid-cols-4 gap-3"
            >
                {Array.from({ length: required }).map((_, index) =>
                    index < collected ? (
                        <span
                            key={index}
                            className="aspect-square rounded-full bg-brand-ink"
                            style={{ transform: `rotate(${tilts[index % tilts.length]}deg)` }}
                        />
                    ) : (
                        <span
                            key={index}
                            className="aspect-square rounded-full border-[2.5px] border-dashed border-brand-ink/40"
                        />
                    ),
                )}
            </div>

            {shut ? (
                <p className="mt-5 text-[15px] leading-6 text-brand-ink/70">
                    Not taking new members. The people already collecting
                    keep every stamp they have.
                </p>
            ) : (
                <Link href={href} className="mt-5 block">
                    <Pill
                        className="w-full font-heading text-lg font-extrabold"
                        style={{ backgroundColor: accent, color: onAccentInk }}
                    >
                        {collected > 0 ? "See your card" : "Start collecting"}
                    </Pill>
                </Link>
            )}
        </Panel>
    );
}

// Where they are and when they are open. The one block on the page
// that is a table of facts, so it is drawn as one.
export function FindUsBlock({
    address,
    directions,
    hours,
}: {
    address: string | null;
    directions: string | null;
    hours: HoursRow[];
}) {
    // Monday first, as the week is read, and days with the same hours
    // said once: "Mon to Fri, 7:30am to 5pm" rather than five lines.
    const rows: { label: string; value: string }[] = [];

    for (const { dayOfWeek, name } of WEEK) {
        const day = hours.find((entry) => entry.day_of_week === dayOfWeek);
        const value =
            !day || day.is_closed || !day.opens_at || !day.closes_at
                ? "Closed"
                : `${formatHour(day.opens_at)} to ${formatHour(day.closes_at)}`;

        const last = rows[rows.length - 1];

        if (last && last.value === value) {
            // Run them together: "Mon" and "Tue" become "Mon to Tue".
            const [from] = last.label.split(" to ");
            last.label = `${from} to ${name.slice(0, 3)}`;
        } else {
            rows.push({ label: name.slice(0, 3), value });
        }
    }

    return (
        <Panel>
            <Heading>Find us</Heading>

            <dl className="mt-4 flex flex-col gap-3 text-[15px]">
                {address && (
                    <div className="flex justify-between gap-4 border-b border-brand-ink/15 pb-3">
                        <dt className="font-semibold">Where</dt>
                        <dd className="m-0 text-right text-brand-ink/75">{address}</dd>
                    </div>
                )}

                {rows.map((row, index) => (
                    <div
                        key={row.label}
                        className={`flex justify-between gap-4 ${
                            index < rows.length - 1 ? "border-b border-brand-ink/15 pb-3" : ""
                        }`}
                    >
                        <dt className="font-semibold">{row.label}</dt>
                        <dd className="m-0 text-right text-brand-ink/75">{row.value}</dd>
                    </div>
                ))}
            </dl>

            {directions && (
                <a
                    href={directions}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-block font-semibold underline underline-offset-4"
                >
                    Get directions
                </a>
            )}
        </Panel>
    );
}
