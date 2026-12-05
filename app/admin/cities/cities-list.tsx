"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
    cityStatus,
    filterCities,
    sortCities,
    type AdminCity,
    type CityFilter,
    type CitySort,
} from "@/lib/cities-admin";
import { createClient } from "@/utils/supabase/client";

import { PostcodeCheckPanel } from "./postcode-check";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// Towns and cities (mockup 188).
//
// A town exists once somebody has sorted a name into it
// (20270513090000), so this page is tidying rather than a step anything
// waits for, and it says so at the top. Nothing on it can stop a
// business joining: an unsorted business has a working page in its own
// words from the moment it saves.

// The three mockup 188 shows. A town nobody has reviewed is still
// marked -- the Status column badges it New -- so it is findable
// without a tab of its own, and CityFilter keeps "new" for the filter
// function's own tests.
const filters: { id: CityFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "with-businesses", label: "With businesses" },
    { id: "hidden", label: "Hidden" },
];

const sorts: { id: CitySort; label: string }[] = [
    { id: "businesses", label: "Most businesses" },
    { id: "newest", label: "Newest" },
    { id: "name", label: "A to Z" },
];

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: DEFAULT_TIME_ZONE });

function madeOn(iso: string) {
    const made = new Date(iso);
    const today = new Date();
    const sameDay = made.toDateString() === today.toDateString();

    return sameDay ? "Today" : day.format(made);
}

// docs/DASHBOARD-PAGES.md §4: the fallback is the page's own shape, so it
// fades in rather than rearranging.
function Loading() {
    return (
        <div role="status" aria-label="Loading towns and cities" className="space-y-8">
            <div className="space-y-3">
                <Skeleton className="h-11 w-72" />
                <Skeleton className="h-5 w-full max-w-xl" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                    <Skeleton key={n} className="h-24 rounded-2xl" />
                ))}
            </div>

            <Skeleton className="h-44 rounded-3xl" />
            <Skeleton className="h-96 rounded-3xl" />
        </div>
    );
}

function Count({ label, value, href }: { label: string; value: number; href?: string }) {
    const inside = (
        <>
            <span className="font-heading text-[32px] font-extrabold leading-none">{value}</span>
            <span className="mt-1 block text-sm text-brand-ink/65">{label}</span>
        </>
    );

    return href && value > 0 ? (
        <Link
            href={href}
            className="rounded-2xl border border-brand-ink/10 bg-white p-5 transition-colors hover:border-brand-ink/25"
        >
            {inside}
        </Link>
    ) : (
        <div className="rounded-2xl border border-brand-ink/10 bg-white p-5">{inside}</div>
    );
}

export function CitiesList({ toSort }: { toSort: number }) {
    const [cities, setCities] = useState<AdminCity[] | null>(null);
    const [waiting, setWaiting] = useState(0);
    const [problem, setProblem] = useState("");
    const [filter, setFilter] = useState<CityFilter>("all");
    const [sort, setSort] = useState<CitySort>("businesses");
    const [search, setSearch] = useState("");

    useEffect(() => {
        const supabase = createClient();

        void (async () => {
            const [all, notLookedUp] = await Promise.all([
                supabase.rpc("cities_for_admin"),
                supabase.rpc("locations_not_looked_up"),
            ]);

            if (all.error) {
                setProblem(all.error.message);
                setCities([]);
                return;
            }

            setCities((all.data ?? []) as AdminCity[]);
            setWaiting(Number(notLookedUp.data ?? 0));
        })();
    }, []);

    const shown = useMemo(
        () => (cities ? sortCities(filterCities(cities, filter, search), sort) : []),
        [cities, filter, search, sort],
    );

    if (!cities) return <Loading />;

    const newAreas = cities.reduce((total, city) => total + Number(city.new_areas), 0);

    return (
        <div className="space-y-8">
            <header>
                <h1 className="font-heading text-[44px] font-extrabold leading-none tracking-[-1.2px]">
                    Towns and cities
                </h1>

                <p className="mt-3 max-w-2xl text-brand-ink/65">
                    Businesses type their own town. You sort each new name once, and every
                    business that types it after goes straight in. Nobody waits on you.
                </p>
            </header>

            {problem && (
                <Alert kind="error">
                    <AlertTitle>Unable to load the towns and cities</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
                <Count
                    label={cities.length === 1 ? "town or city" : "towns and cities"}
                    value={cities.length}
                />
                <Count label="names to sort" value={toSort} href="/admin/cities/to-sort" />
                <Count label="new areas" value={newAreas} />
            </div>

            <PostcodeCheckPanel />

            <section className="rounded-3xl border border-brand-ink/10 bg-white">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-ink/10 p-6">
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Which towns and cities">
                        {filters.map((option) => (
                            <Button
                                key={option.id}
                                type="button"
                                size="sm"
                                variant={filter === option.id ? "ink" : "outline"}
                                aria-pressed={filter === option.id}
                                onClick={() => setFilter(option.id)}
                            >
                                {option.label}{" "}
                                <span className="opacity-70">
                                    {filterCities(cities, option.id, "").length}
                                </span>
                            </Button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="city-search" className="text-xs">
                                Search towns and cities
                            </Label>
                            <Input
                                id="city-search"
                                value={search}
                                placeholder="Bath"
                                className="h-9 w-44"
                                onChange={(event) => setSearch(event.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="city-sort" className="text-xs">
                                Sort
                            </Label>
                            <select
                                id="city-sort"
                                value={sort}
                                onChange={(event) => setSort(event.target.value as CitySort)}
                                className="h-9 rounded-md border border-brand-ink/15 bg-white px-2 text-sm"
                            >
                                {sorts.map((option) => (
                                    <option key={option.id} value={option.id}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {shown.length === 0 ? (
                    <p className="p-6 text-sm text-brand-ink/65">
                        {cities.length === 0
                            ? "No city has made itself yet. The first business to sign up makes one."
                            : "No city matches that."}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] text-sm">
                            <thead className="text-left text-xs uppercase tracking-wide text-brand-ink/55">
                                <tr className="border-b border-brand-ink/10">
                                    <th className="px-6 py-3 font-semibold">Town or city</th>
                                    <th className="px-6 py-3 font-semibold">Names that go here</th>
                                    <th className="px-6 py-3 font-semibold">Businesses</th>
                                    <th className="px-6 py-3 font-semibold">Leads</th>
                                    <th className="px-6 py-3 font-semibold">Areas</th>
                                    <th className="px-6 py-3 font-semibold">Made</th>
                                    <th className="px-6 py-3 font-semibold">Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {shown.map((city) => (
                                    <tr key={city.id} className="border-b border-brand-ink/5 last:border-0">
                                        <td className="px-6 py-4">
                                            <Link
                                                href={`/admin/cities/${city.slug}`}
                                                className="font-medium underline-offset-2 hover:underline"
                                            >
                                                {city.name}
                                            </Link>
                                        </td>
                                        {/* The names sorted into it, as
                                            mockup 188 shows them: three,
                                            then how many more. A town with
                                            none is one nobody has sorted a
                                            name into yet. */}
                                        <td className="px-6 py-4 text-brand-ink/70">
                                            {city.names_here.length === 0
                                                ? "—"
                                                : city.names_here.slice(0, 3).join(", ") +
                                                  (city.names_here.length > 3
                                                      ? ` and ${city.names_here.length - 3} more`
                                                      : "")}
                                        </td>
                                        <td className="px-6 py-4 text-brand-ink/70">
                                            {city.live_businesses} live of {city.all_businesses}
                                        </td>
                                        <td className="px-6 py-4 text-brand-ink/70">{city.leads}</td>
                                        <td className="px-6 py-4 text-brand-ink/70">
                                            {city.areas}
                                            {Number(city.new_areas) > 0 && (
                                                <span className="ml-1 text-brand-ink/55">
                                                    ({city.new_areas} new)
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-brand-ink/70">{madeOn(city.created_at)}</td>
                                        <td className="px-6 py-4">
                                            <Badge
                                                className={
                                                    cityStatus(city) === "New"
                                                        ? "bg-brand-accent/25 text-brand-ink"
                                                        : cityStatus(city) === "Hidden"
                                                            ? "bg-brand-ink/10 text-brand-ink/70"
                                                            : "bg-brand-ink/5 text-brand-ink/70"
                                                }
                                            >
                                                {cityStatus(city)}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="space-y-1 border-t border-brand-ink/10 p-6 text-sm text-brand-ink/65">
                    <p>
                        Showing {shown.length} of {cities.length}. A town with no live business
                        isn&apos;t on the site yet; it shows here so you can see it coming.
                    </p>

                    {/* An outage that never recovered has to be visible
                        somewhere, and this is the page that would notice. */}
                    {waiting > 0 && (
                        <p>
                            {waiting} {waiting === 1 ? "business couldn't" : "businesses couldn't"} be looked
                            up yet; {waiting === 1 ? "it" : "they"} will be filed tonight.
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
}
