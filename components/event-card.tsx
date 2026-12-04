import { businessPath } from "@/lib/slugs";
import Link from "next/link";
import { FiCalendar, FiMapPin } from "react-icons/fi";

import { formatEventTime } from "@/lib/uk-time";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

export type EventSummary = {
    id: string;
    title: string;
    description: string;
    starts_at: string;
    ends_at: string | null;
    location: string | null;
    price: string | null;
    business?: { id: string; slug: string; name: string } | null;
};

export function EventCard({ event }: { event: EventSummary }) {
    const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: DEFAULT_TIME_ZONE }).format(new Date(event.starts_at));
    const month = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: DEFAULT_TIME_ZONE }).format(new Date(event.starts_at));

    return (
        <article className="flex gap-4 rounded-2xl border border-brand-ink/10 bg-white p-5">
            <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-accent/10 text-[#C2341F]">
                <span className="text-2xl font-semibold leading-none">{day}</span>
                <span className="text-xs font-semibold uppercase">{month}</span>
            </div>
            <div className="min-w-0">
                <h3 className="font-semibold leading-snug">
                    <Link href={`/events/${event.id}`} className="hover:text-brand-accent-text">
                        {event.title}
                    </Link>
                </h3>
                {event.business && (
                    <p className="mt-0.5 text-sm">
                        <Link href={businessPath(event.business)} className="text-brand-ink/70 hover:text-brand-accent-text">
                            {event.business.name}
                        </Link>
                    </p>
                )}
                <p className="mt-2 flex items-center gap-1.5 text-sm text-brand-ink/70">
                    <FiCalendar aria-hidden="true" className="shrink-0" />
                    {formatEventTime(event.starts_at, event.ends_at)}
                    {event.price ? ` · ${event.price}` : ""}
                </p>
                {event.location && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-ink/70">
                        <FiMapPin aria-hidden="true" className="shrink-0" />
                        {event.location}
                    </p>
                )}
            </div>
        </article>
    );
}
