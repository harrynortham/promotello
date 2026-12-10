"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
    FiArrowRight,
    FiSearch,
} from "react-icons/fi";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { company } from "@/lib/legal";

export type HelpGuide = {
    id: string;
    category: string;
    title: string;
    description: string;
    steps: string[];
    // Lists that aren't sequences — the reasons something gets turned
    // down, what a suspension does and doesn't do. Steps are numbered,
    // and numbering a list of causes reads as an order to do them in.
    lists?: { title: string; items: string[] }[];
    note?: string;
    link?: {
        label: string;
        href: string;
    };
};

type HelpCentreProps = {
    audience: string;
    title: string;
    description: string;
    searchPlaceholder: string;
    guides: HelpGuide[];
    contactHref: string;
    // The other help centre, when there is a reason to offer it.
    // Neither one points at the other now: a customer reading about
    // their stamp card is not shopping for a way to run a place, and
    // the link was the only thing taking them out of /me.
    alternateHref?: string;
    alternateLabel?: string;
    gettingStartedHref?: string;
};

export default function HelpCentre({
    audience,
    title,
    description,
    searchPlaceholder,
    guides,
    contactHref,
    alternateHref,
    alternateLabel,
    gettingStartedHref,
}: HelpCentreProps) {
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("All topics");

    // An email that says "why an offer isn't approved" links straight at
    // the article. Without this the page scrolls to a closed accordion,
    // so the answer is one click further away than the link promised.
    useEffect(() => {
        function openTheLinkedOne() {
            const id = window.location.hash.slice(1);
            if (!id) return;

            const article = document.getElementById(id);
            if (!(article instanceof HTMLDetailsElement)) return;

            article.open = true;
            article.scrollIntoView({ block: "start" });
        }

        openTheLinkedOne();
        window.addEventListener("hashchange", openTheLinkedOne);

        return () => window.removeEventListener("hashchange", openTheLinkedOne);
    }, []);

    const categories = [
        "All topics",
        ...new Set(guides.map((guide) => guide.category)),
    ];

    const query = search.trim().toLowerCase();

    const filteredGuides = guides.filter((guide) => {
        const matchesCategory =
            category === "All topics" || guide.category === category;

        const searchableText = [
            guide.title,
            guide.description,
            guide.category,
            ...guide.steps,
            ...(guide.lists ?? []).flatMap((list) => [list.title, ...list.items]),
            guide.note ?? "",
        ]
            .join(" ")
            .toLowerCase();

        return matchesCategory && (!query || searchableText.includes(query));
    });

    const visibleCategories = categories
        .filter((item) => item !== "All topics")
        .filter((item) =>
            filteredGuides.some((guide) => guide.category === item),
        );

    const hasFilters = Boolean(query) || category !== "All topics";

    function clearFilters() {
        setSearch("");
        setCategory("All topics");
    }

    return (
        // docs/restyle/mockups/30-help-centre.html. The topic list
        // and the guides are the page's own; the mockup's are a
        // sketch. The search box stays because the search is real --
        // it filters the guides as you type.
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <section className="py-10 sm:py-14">
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        {audience}
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        {title}
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        {description}
                    </p>

                    <div className="relative mt-8 max-w-xl">
                        <Label htmlFor="help-search" className="sr-only">
                            Search help guides
                        </Label>

                        <FiSearch
                            aria-hidden="true"
                            className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-brand-ink/50"
                        />

                        <Input
                            id="help-search"
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={searchPlaceholder}
                            className="h-14 rounded-full border-0 bg-brand-paper pl-13 text-brand-ink placeholder:text-brand-ink/50"
                        />
                    </div>
                </section>

                <div className="pb-6">
                {/* An info message, which is what this is: worth
                    saying, nothing wrong, nothing to do with a plan.
                    It was a hand-styled Card, which is the one thing
                    docs/restyle/DESIGN.md says not to do with a
                    message. */}
                {gettingStartedHref && !hasFilters && (
                    <Alert kind="info" className="mb-8">
                        <AlertTitle>New to Promotello?</AlertTitle>

                        <AlertDescription>
                            Follow our getting started guide to prepare your business and your
                            first offer.
                        </AlertDescription>

                        {/* AlertAction shapes the pill and takes its
                            colour from the kind above, so the link
                            needs no styling of its own. */}
                        <AlertAction>
                            <Link href={gettingStartedHref}>
                                Open the setup guide
                                <FiArrowRight aria-hidden="true" />
                            </Link>
                        </AlertAction>
                    </Alert>
                )}

                {/* The mockup's topic grid, from the categories
                    that exist rather than the seven it invents.
                    Choosing one is the same as pressing its chip
                    below, so there is one filter and two ways in. */}
                {!hasFilters && (
                    <section className="mb-10">
                        <h2 className="font-heading text-4xl font-extrabold tracking-tight">
                            Pick a topic.
                        </h2>

                        <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {categories
                                .filter((item) => item !== "All topics")
                                .map((item) => {
                                    const count = guides.filter(
                                        (guide) => guide.category === item,
                                    ).length;

                                    return (
                                        <li key={item}>
                                            <button
                                                type="button"
                                                onClick={() => setCategory(item)}
                                                className="flex h-full w-full flex-col rounded-[22px] bg-[#24221F] p-6 text-left text-brand-paper transition-colors hover:bg-[#3A3731]"
                                            >
                                                <span className="font-heading text-xl font-extrabold tracking-tight">
                                                    {item}
                                                </span>

                                                <span className="mt-2 text-sm text-[#A8A39A]">
                                                    {count} {count === 1 ? "guide" : "guides"}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                        </ul>
                    </section>
                )}

                <nav
                    aria-label="Filter help topics"
                    className="flex flex-wrap gap-2"
                >
                    {/* The same pill Features wears over its own
                        list: #24221F, 16px of padding, 14px
                        semibold. These were small outline buttons,
                        which is a different thing in the same
                        place. */}
                    {categories.map((item) => (
                        <button
                            key={item}
                            type="button"
                            aria-pressed={category === item}
                            onClick={() => setCategory(item)}
                            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ${
                                category === item
                                    ? "bg-brand-accent text-brand-on-accent"
                                    : "bg-[#24221F] text-brand-paper hover:bg-[#3A3731]"
                            }`}
                        >
                            {item}
                        </button>
                    ))}
                </nav>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <p
                        role="status"
                        className="text-sm text-brand-paper/60"
                    >
                        {filteredGuides.length} guide
                        {filteredGuides.length === 1 ? "" : "s"}
                        {hasFilters ? " found" : " available"}
                    </p>

                    {hasFilters && (
                        <Button
                            type="button"
                            variant="quiet"
                            size="sm"
                            onClick={clearFilters}
                        >
                            Clear filters
                        </Button>
                    )}
                </div>

                {filteredGuides.length === 0 ? (
                    <Card className="mt-8 rounded-[22px] border-dashed border-brand-paper/25 bg-transparent text-brand-paper shadow-none">
                        <CardContent className="px-6 py-12 text-center">
                            <h2 className="text-xl font-semibold">
                                We couldn’t find a matching guide
                            </h2>

                            <p className="mt-3 leading-7 text-[#D9D4C8]">
                                Try a shorter search, choose another topic,
                                or contact us for help.
                            </p>

                            <div className="mt-6 flex flex-wrap justify-center gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={clearFilters}
                                >
                                    Show all guides
                                </Button>

                                <Button
                                    variant="outline"
                                    render={<Link href={contactHref} />}
                                    nativeButton={false}
                                >
                                    Contact support
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="mt-10 space-y-12">
                        {visibleCategories.map((topic) => (
                            <section key={topic}>
                                <h2 className="text-2xl font-semibold tracking-tight">
                                    {topic}
                                </h2>

                                <div className="mt-5 space-y-3">
                                    {filteredGuides
                                        .filter(
                                            (guide) =>
                                                guide.category === topic,
                                        )
                                        .map((guide) => (
                                            <details
                                                key={guide.id}
                                                id={guide.id}
                                                className="group scroll-mt-28 rounded-[22px] bg-brand-paper text-brand-ink"
                                            >
                                                <summary className="flex cursor-pointer list-none items-start justify-between gap-5 rounded-2xl p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6 [&::-webkit-details-marker]:hidden">
                                                    <span>
                                                        <span className="block font-heading text-[19px] font-extrabold leading-7">
                                                            {guide.title}
                                                        </span>

                                                        <span className="mt-1 block text-sm leading-6 text-brand-ink">
                                                            {guide.description}
                                                        </span>
                                                    </span>

                                                    <span
                                                        aria-hidden="true"
                                                        className="mt-1 flex size-6 shrink-0 items-center justify-center font-heading text-2xl font-extrabold leading-none text-brand-ink"
                                                    >
                                                        <span className="group-open:hidden">
                                                            +
                                                        </span>
                                                        <span className="hidden group-open:inline">
                                                            −
                                                        </span>
                                                    </span>
                                                </summary>

                                                <div className="px-5 pb-6 sm:px-6">
                                                    <ol className="list-decimal space-y-3 pl-5 text-sm leading-7 text-brand-ink">
                                                        {guide.steps.map(
                                                            (step, index) => (
                                                                <li
                                                                    key={index}
                                                                    className="pl-2"
                                                                >
                                                                    {step}
                                                                </li>
                                                            ),
                                                        )}
                                                    </ol>

                                                    {(guide.lists ?? []).map((list) => (
                                                        <div key={list.title} className="mt-5">
                                                            <p className="text-sm font-semibold text-brand-ink">
                                                                {list.title}
                                                            </p>

                                                            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-7 text-brand-ink">
                                                                {list.items.map((item, index) => (
                                                                    <li key={index} className="pl-1">
                                                                        {item}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    ))}

                                                    {guide.note && (
                                                        <p className="mt-5 rounded-xl bg-[#E8E2D3] p-4 text-sm leading-7 text-brand-ink">
                                                            {guide.note}
                                                        </p>
                                                    )}

                                                    {guide.link && (
                                                        <Button
                                                            variant="quiet"
                                                            render={
                                                                <Link
                                                                    href={
                                                                        guide
                                                                            .link
                                                                            .href
                                                                    }
                                                                />
                                                            }
                                                            nativeButton={false}
                                                            // The pill the messages wear, not
                                                            // a small outline one: the same
                                                            // press in the same place should
                                                            // look the same.
                                                            size="lg"
                                                            className="mt-5"
                                                        >
                                                            {guide.link.label}
                                                            <FiArrowRight aria-hidden="true" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </details>
                                        ))}
                                </div>
                            </section>
                        ))}
                    </div>
                )}

                {/* Another info message: nothing is wrong, nothing
                    is theirs to fix, it is worth saying. Drawn by
                    Alert like every other message rather than as a
                    panel of its own. */}
                <Alert kind="info" className="mt-14">
                    <AlertTitle>Can&apos;t find it?</AlertTitle>

                    <AlertDescription>
                        Tell us what you were trying to do and what happened. Please
                        don&rsquo;t send passwords, payment details, or redemption codes.
                    </AlertDescription>

                    <AlertAction>
                        <Link href={contactHref}>
                            Contact support
                            <FiArrowRight aria-hidden="true" />
                        </Link>
                    </AlertAction>

                    {/* The two ways out that were under the old panel.
                        Dropping them with it would have taken the
                        email address and the other help centre off
                        the page. */}
                    <p className="mt-4 text-sm">
                        Or email{" "}
                        <a
                            href={`mailto:${company.supportEmail}`}
                            className="font-medium underline underline-offset-4"
                        >
                            {company.supportEmail}
                        </a>
                    </p>

                    {alternateHref && alternateLabel && (
                        <p className="mt-2 text-sm">
                            <Link
                                href={alternateHref}
                                className="font-medium underline underline-offset-4"
                            >
                                {alternateLabel}
                            </Link>
                        </p>
                    )}
                </Alert>
                </div>
            </div>
        </main>
    );
}