

import { formatHour, WEEK, type HoursRow } from "@/lib/business-hours";
import { Button } from "@/components/ui/button";

// The blocks a shop page is made of, below the links
// (docs/restyle/mockups/05-shop-page-example.html).

function Panel({ children }: { children: React.ReactNode }) {
    return <section className="rounded-[22px] bg-[#E8E2D3] p-6">{children}</section>;
}

function Heading({ children }: { children: React.ReactNode }) {
    return <h2 className="font-heading text-[22px] font-extrabold tracking-tight">{children}</h2>;
}

export function FindUsBlock({
    address,
    directions,
    hours,
    openLabel,
    mapUrl,
    businessName,
}: {
    address: string | null;
    directions: string | null;
    hours: HoursRow[];
    // "open now", or whatever the real status is.
    openLabel?: string | null;
    // Built on the server (lib/static-map.ts), because the key must
    // not be in the bundle this file ships in.
    mapUrl?: string | null;
    businessName?: string;
}) {
    // Monday first, as the week is read, and days with the same hours
    // said once: "Mon to Fri, 7:30am to 5pm" rather than five lines.
    const rows: { label: string; value: string }[] = [];

    // A business that has never filled its hours in has no rows, and
    // every day then reads "Closed" -- a page telling visitors the
    // place is shut all week because nobody has typed anything yet.
    // Mockup 215: a place that has just joined shows no Hours at all.
    for (const { dayOfWeek, name } of hours.length > 0 ? WEEK : []) {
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
        <>
            {rows.length > 0 && (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        {openLabel ? `Hours · ${openLabel}` : "Hours"}
                    </span>

                    <dl className="m-0 flex flex-col gap-1.5">
                        {rows.map((row) => (
                            <div key={row.label} className="flex justify-between gap-4 text-[16px] leading-[1.45]">
                                <dt className="m-0">{row.label}</dt>
                                <dd className="m-0 text-[#4F4A42]">{row.value}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}

            {address && (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        Find us
                    </span>

                    <p className="m-0 text-[16px] leading-[1.45]">{address}</p>

                    {/* Where they are, before the button that takes
                        you there (213): a 130px tile with the place
                        marked on it. The tile is the whole tap
                        target, so somebody who presses the map gets
                        the map rather than nothing. */}
                    <a
                        href={directions ?? undefined}
                        target={directions ? "_blank" : undefined}
                        rel={directions ? "noreferrer" : undefined}
                        aria-label={directions ? "Open this address in Maps" : undefined}
                        className="flex h-[130px] items-center justify-center overflow-hidden rounded-[16px] bg-[#DDD7C9] no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151412]"
                    >
                        {mapUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- the address carries a key, so it is not run through the image optimiser, which would put it in a second url
                            <img
                                src={mapUrl}
                                alt={`Map showing where ${businessName ?? "the place"} is`}
                                width={640}
                                height={169}
                                loading="lazy"
                                className="size-full object-cover"
                            />
                        ) : (
                            // No key, no picture: the tile the mockup
                            // draws, which still says "here".
                            <span
                                aria-hidden="true"
                                className="size-[18px] rounded-[50%] border-4 border-brand-paper bg-[#151412]"
                            />
                        )}
                    </a>

                    {directions && (
                        <Button
                            variant="soft"
                            // The pair at the top of the page is ink
                            // and soft; this is the same second
                            // choice, and 213 gives it the whole row.
                            className="mt-1 w-full no-underline"
                            render={<a href={directions} target="_blank" rel="noreferrer" />}
                            nativeButton={false}
                        >
                            Directions
                        </Button>
                    )}
                </section>
            )}
        </>
    );
}
