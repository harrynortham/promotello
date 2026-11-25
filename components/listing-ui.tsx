import Image from "next/image";
import Link from "next/link";
import { FiArrowRight, FiChevronDown, FiSearch } from "react-icons/fi";

import { Button } from "@/components/ui/button";

// Small building blocks shared by the customer listing pages.

export function SectionHeading({
    eyebrow,
    title,
    description,
    href,
    linkLabel,
}: {
    eyebrow?: string;
    title: string;
    description?: string;
    href?: string;
    linkLabel?: string;
}) {
    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
                {eyebrow && (
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-accent-text">
                        {eyebrow}
                    </p>
                )}

                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-brand-ink sm:text-3xl">
                    {title}
                </h2>

                {description && (
                    <p className="mt-2 max-w-2xl text-brand-ink/65">{description}</p>
                )}
            </div>

            {href && (
                <Link
                    href={href}
                    className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-ink hover:text-brand-accent-text"
                >
                    {linkLabel ?? "See all"}
                    <FiArrowRight aria-hidden="true" />
                </Link>
            )}
        </div>
    );
}

// Pill link used for category, area and sort filters.
export function FilterChip({
    href,
    active,
    children,
}: {
    href: string;
    active: boolean;
    children: React.ReactNode;
}) {
    return (
        <Link
            href={href}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition ${active
                ? "border-brand-ink bg-brand-ink text-white"
                : "border-brand-ink/15 bg-white text-brand-ink/75 hover:border-brand-ink/40 hover:text-brand-ink"
                }`}
        >
            {children}
        </Link>
    );
}

// Plain GET form so search works without JavaScript and keeps filters.
export function SearchForm({
    action,
    defaultValue,
    placeholder,
    label,
    hidden = {},
    size = "md",
}: {
    action: string;
    defaultValue?: string;
    // An example of what to type, not a description of the field. The
    // two were the same string, which meant a placeholder worth reading
    // — "dog yoga in Kingsdown" — would have been read out as the name
    // of the box.
    placeholder: string;
    // What the field is, for anyone who cannot see the placeholder.
    label: string;
    hidden?: Record<string, string | undefined>;
    size?: "md" | "lg";
}) {
    return (
        <form
            action={action}
            role="search"
            // self-start so this keeps its own height. On the home page
            // it shares a grid row with the location picker, which grows
            // when that reports "Finding you…" — and a stretching row
            // took the search box from 66px to 88px with it, while
            // somebody was aiming at it. The picker still stretches, so
            // the two stay level when there is no message.
            className={`flex w-full self-start items-center gap-2 rounded-2xl border border-brand-ink/10 bg-white p-1.5 shadow-sm ${size === "lg" ? "sm:p-2" : ""}`}
        >
            {Object.entries(hidden).map(([name, value]) =>
                value ? <input key={name} type="hidden" name={name} value={value} /> : null,
            )}

            <FiSearch aria-hidden="true" className="ml-3 size-5 shrink-0 text-brand-ink/65" />

            <input
                type="search"
                name="search"
                defaultValue={defaultValue}
                placeholder={placeholder}
                aria-label={label}
                className={`min-w-0 flex-1 bg-transparent px-1 text-brand-ink outline-none placeholder:text-brand-ink/65 ${size === "lg" ? "h-12 text-base" : "h-10 text-sm"}`}
            />

            <Button type="submit" size={size === "lg" ? "lg" : "default"} className="shrink-0 rounded-xl">
                Search
            </Button>
        </form>
    );
}

export function EmptyState({
    title,
    description,
    href,
    linkLabel,
}: {
    title: string;
    description: string;
    href?: string;
    linkLabel?: string;
}) {
    return (
        <div className="rounded-3xl border border-dashed border-brand-ink/20 bg-white px-6 py-14 text-center">
            <h3 className="text-xl font-semibold text-brand-ink">{title}</h3>
            <p className="mx-auto mt-2 max-w-md text-brand-ink/65">{description}</p>

            {href && (
                <Button
                    render={<Link href={href} />}
                    nativeButton={false}
                    variant="outline"
                    className="mt-6"
                >
                    {linkLabel ?? "Clear filters"}
                </Button>
            )}
        </div>
    );
}

// The foot of a listing: how much of it you're looking at, and a way to see
// more of it.
//
// A link, not a button, and the page it leads to renders the longer list on
// the server. So it works before (and without) JavaScript, the back button
// takes you to what you were looking at, and a shared URL shows the reader
// the same screenfuls the sender had open. `scroll={false}` keeps you where
// you are as the new ones appear below.
//
// Not an endless scroll: that takes the footer away from anyone who wants
// it, and loses your place the moment you follow a result and come back.
export function ShowMore({
    shown,
    total,
    paged,
    nextHref,
    capped,
    noun,
}: {
    shown: number;
    total: number;
    // Whether the listing is longer than one screenful at all.
    paged: boolean;
    // Where to see the next screenful, or null when this is all of them.
    nextHref: string | null;
    // More results than the page will render however often you press.
    capped?: boolean;
    // What is being listed, e.g. "offers".
    noun: string;
}) {
    // A listing that fits on one screenful says nothing; a longer one keeps
    // saying how much of it you have, including once you have all of it.
    if (!paged) {
        return null;
    }

    return (
        <div className="mt-10 flex flex-col items-center gap-4">
            <p aria-live="polite" className="text-sm text-brand-ink/65">
                Showing {shown} of {total} {noun}
            </p>

            {nextHref ? (
                // A plain link, styled as a button: it goes somewhere, and
                // it should say "link" to a screen reader and open in a new
                // tab if that's what someone wants.
                <Link
                    href={nextHref}
                    scroll={false}
                    className="inline-flex items-center gap-2 rounded-full border border-brand-ink/15 bg-white px-6 py-3 text-sm font-semibold text-brand-ink transition hover:border-brand-ink/40 hover:bg-brand-ink/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent-text"
                >
                    Show more {noun}
                    <FiChevronDown aria-hidden="true" className="size-4" />
                </Link>
            ) : (
                capped && (
                    <p className="max-w-sm text-center text-sm text-brand-ink/65">
                        That is as many as we show at once. Search, or filter by
                        category or area, to narrow it down.
                    </p>
                )
            )}
        </div>
    );
}

export function CategoryTile({
    href,
    name,
    tagline,
    image,
    count,
    size = "md",
}: {
    href: string;
    name: string;
    tagline?: string | null;
    image: string;
    count?: number;
    size?: "md" | "lg";
}) {
    return (
        <Link
            href={href}
            className={`group relative isolate flex overflow-hidden rounded-2xl bg-brand-ink ${size === "lg" ? "aspect-[4/3]" : "aspect-[5/4]"}`}
        >
            <Image
                src={image}
                alt=""
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="-z-10 object-cover transition duration-500 group-hover:scale-105"
            />

            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-ink/90 via-brand-ink/30 to-transparent" />

            <div className="mt-auto p-5 text-white">
                <h3 className={`font-semibold tracking-tight ${size === "lg" ? "text-2xl" : "text-xl"}`}>
                    {name}
                </h3>

                {tagline && <p className="mt-1 text-sm text-white/80">{tagline}</p>}

                {count !== undefined && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold">
                        {count} {count === 1 ? "offer" : "offers"}
                        <FiArrowRight aria-hidden="true" className="transition group-hover:translate-x-0.5" />
                    </p>
                )}
            </div>
        </Link>
    );
}

// Builds a URL from the current query, applying updates (null removes a key).
export function hrefWith(
    path: string,
    current: Record<string, string | undefined>,
    updates: Record<string, string | null>,
) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries({ ...current, ...updates })) {
        if (value) {
            params.set(key, value);
        }
    }

    const query = params.toString();
    return query ? `${path}?${query}` : path;
}
