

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
}: {
    address: string | null;
    directions: string | null;
    hours: HoursRow[];
    // "open now", or whatever the real status is.
    openLabel?: string | null;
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

                    {directions && (
                        <Button variant="outline" className="mt-1 w-fit no-underline" render={<a href={directions}
                            target="_blank"
                            rel="noreferrer" />} nativeButton={false}>
                            Directions
                        </Button>
                    )}
                </section>
            )}
        </>
    );
}
