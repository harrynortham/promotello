"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
    isShown,
    type AdminArea,
    type AdminCity,
    type SaysItsIn,
} from "@/lib/cities-admin";
import { possibleDuplicates } from "@/lib/places/similar";
import { createClient } from "@/utils/supabase/client";

import { Confirm, usePreview } from "./confirm";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// One city (mockup 189).
//
// Everything here is optional, and nothing here can stop a business
// signing up or going live. What it is for: the council's name is rarely
// what people say, two councils are sometimes one city, and areas typed
// by businesses pick up near-duplicates.
//
// Every change that moves anything shows how much first (mockup 190) and
// is written to the audit log by the function that makes it
// (20270510090000).

type Council = { district_code: string; district_name: string; businesses: number; leads: number };

const when = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: DEFAULT_TIME_ZONE,
});

function Panel({
    title,
    describe,
    action,
    children,
}: {
    title: string;
    describe?: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-3xl border border-brand-ink/10 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h2 className="font-heading text-xl font-extrabold">{title}</h2>
                    {describe && <p className="mt-2 max-w-2xl text-sm text-brand-ink/65">{describe}</p>}
                </div>
                {action}
            </div>

            <div className="mt-5">{children}</div>
        </section>
    );
}

function Loading() {
    return (
        <div role="status" aria-label="Loading the city" className="space-y-8">
            <Skeleton className="h-5 w-36" />
            <div className="space-y-3">
                <Skeleton className="h-11 w-80" />
                <Skeleton className="h-5 w-full max-w-2xl" />
            </div>
            {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-56 rounded-3xl" />
            ))}
        </div>
    );
}

export default function CityPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = use(params);
    const supabase = createClient();

    const [city, setCity] = useState<AdminCity | null | "missing">(null);
    const [others, setOthers] = useState<AdminCity[]>([]);
    const [councils, setCouncils] = useState<Council[]>([]);
    const [areas, setAreas] = useState<AdminArea[]>([]);
    const [said, setSaid] = useState<SaysItsIn[]>([]);
    const [problem, setProblem] = useState("");
    const [done, setDone] = useState("");

    // Bumped by every change, which is what reloads the page's data: the
    // functions that move things also re-file locations, so reading again
    // is the only way to show what actually happened.
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let alive = true;
        const supabase = createClient();

        // Reads everything and returns it, rather than setting state as it
        // goes: one set at the end means the page never draws half a city.
        type Loaded =
            | { error: string }
            | { missing: true }
            | {
                city: AdminCity;
                others: AdminCity[];
                areas: AdminArea[];
                said: SaysItsIn[];
                councils: Council[];
            };

        async function read(): Promise<Loaded> {
            const { data, error } = await supabase.rpc("cities_for_admin");

            if (error) return { error: error.message };

            const all = (data ?? []) as AdminCity[];
            // Its old slugs work too, because this page gets linked to and
            // renaming is the thing it is most used for.
            const found = all.find((row) => row.slug === slug) ?? all.find((row) => row.id === slug);

            if (!found) return { missing: true };

            const [areaRows, saidRows, districtRows] = await Promise.all([
                supabase.rpc("areas_for_admin", { for_city_id: found.id }),
                supabase.rpc("says_its_in", { for_city_id: found.id }),
                supabase
                    .from("city_districts")
                    .select("district_code, district_name")
                    .eq("city_id", found.id)
                    .order("district_name"),
            ]);

            // Each council's own numbers, for the split-out preview beside
            // it: "4 businesses move" has to be there before anybody
            // presses, not after.
            const rows = (districtRows.data ?? []) as { district_code: string; district_name: string }[];
            const counted = await Promise.all(
                rows.map(async (row) => {
                    const { data: preview } = await supabase
                        .rpc("split_council_preview", {
                            in_country: found.country,
                            in_district_code: row.district_code,
                        })
                        .maybeSingle<{ businesses: number; leads: number }>();

                    return {
                        ...row,
                        businesses: Number(preview?.businesses ?? 0),
                        leads: Number(preview?.leads ?? 0),
                    };
                }),
            );

            return {
                city: found,
                others: all.filter((row) => row.id !== found.id && row.country === found.country),
                areas: (areaRows.data ?? []) as AdminArea[],
                said: (saidRows.data ?? []) as SaysItsIn[],
                councils: counted,
            };
        }

        void read().then((answer) => {
            if (!alive) return;

            if ("error" in answer) {
                setProblem(answer.error);
                setCity("missing");
                return;
            }

            if ("missing" in answer) {
                setCity("missing");
                return;
            }

            setCity(answer.city);
            setOthers(answer.others);
            setAreas(answer.areas);
            setSaid(answer.said);
            setCouncils(answer.councils);
        });

        return () => {
            alive = false;
        };
    }, [slug, version]);

    if (city === null) return <Loading />;

    if (city === "missing") {
        return (
            <div className="space-y-6">
                <Button render={<Link href="/admin/cities" />} nativeButton={false} variant="quiet" size="sm">
                    <FiArrowLeft aria-hidden="true" /> Cities and areas
                </Button>

                <Alert kind="error">
                    <AlertTitle>No city at that address</AlertTitle>
                    <AlertDescription>
                        {problem || "It may have been merged into another one. The list has them all."}
                    </AlertDescription>
                </Alert>
            </div>
        );
    }

    // PromiseLike rather than Promise, because a Supabase query builder is
    // awaitable without being a Promise.
    async function run(work: PromiseLike<{ error: { message: string } | null }>, said: string) {
        setProblem("");
        setDone("");

        const { error } = await work;

        if (error) {
            setProblem(error.message);
            return false;
        }

        setDone(said);
        setVersion((current) => current + 1);
        return true;
    }

    return (
        <div className="space-y-8">
            <Button render={<Link href="/admin/cities" />} nativeButton={false} variant="quiet" size="sm">
                <FiArrowLeft aria-hidden="true" /> Cities and areas
            </Button>

            <header className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-heading text-[44px] font-extrabold leading-none tracking-[-1.2px]">
                        {city.name}
                    </h1>

                    {city.reviewed_at === null && (
                        <Badge className="bg-brand-accent/25 text-brand-ink">New</Badge>
                    )}

                    {city.hidden && <Badge className="bg-brand-ink/10 text-brand-ink/70">Hidden</Badge>}
                </div>

                <p className="text-sm text-brand-ink/65">
                    promotello.com/offers/{city.slug} · {city.live_businesses} live{" "}
                    {city.live_businesses === 1 ? "business" : "businesses"} of {city.all_businesses} ·{" "}
                    {city.leads} {city.leads === 1 ? "lead" : "leads"}
                    {Number(city.says_its_in) > 0 && <> · {city.says_its_in} say they&apos;re somewhere else</>}
                    {" · "}
                    {isShown(city)
                        ? "on the site"
                        : city.hidden
                            ? "hidden"
                            : "not on the site yet — no live business"}
                </p>

                <div className="flex flex-wrap gap-2">
                    <HideCity city={city} onDone={run} />

                    {city.reviewed_at === null && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                void run(
                                    supabase.rpc("mark_city_reviewed", { for_city_id: city.id }),
                                    `${city.name} is marked reviewed.`,
                                )
                            }
                        >
                            Mark reviewed
                        </Button>
                    )}
                </div>
            </header>

            {done && (
                <Alert kind="success">
                    <AlertTitle>Done</AlertTitle>
                    <AlertDescription>{done}</AlertDescription>
                </Alert>
            )}

            {problem && (
                <Alert kind="error">
                    <AlertTitle>That didn&apos;t work</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            {city.reviewed_at === null && (
                <Alert kind="info">
                    <AlertTitle>This city made itself on {when.format(new Date(city.created_at))}</AlertTitle>
                    <AlertDescription>
                        It is named after its council. Check the name and the areas, then mark it reviewed.
                        Until you do, it stays in New.
                    </AlertDescription>
                </Alert>
            )}

            <NameAndAddress city={city} onDone={run} />
            <Councils city={city} councils={councils} others={others} onDone={run} />
            <SaysItsInPanel city={city} said={said} onDone={run} />
            <Areas areas={areas} onDone={run} />
            <PhotosAndCentre city={city} onDone={run} />

            <Panel
                title="Recent changes"
                describe="Every change to this city is written down. The audit log has all of it."
            >
                <Button render={<Link href="/admin/audit-logs" />} nativeButton={false} variant="outline">
                    Everything in the audit log
                </Button>
            </Panel>
        </div>
    );
}

type Run = (
    work: PromiseLike<{ error: { message: string } | null }>,
    said: string,
) => Promise<boolean>;

function NameAndAddress({ city, onDone }: { city: AdminCity; onDone: Run }) {
    const supabase = createClient();
    const [name, setName] = useState(city.name);
    const [slug, setSlug] = useState(city.slug);
    const [saving, setSaving] = useState(false);

    const changed = name.trim() !== city.name || slug.trim() !== city.slug;

    return (
        <Panel
            title="Name and address"
            describe="The council's name is where it starts. Call it what people say."
        >
            <form
                className="space-y-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    setSaving(true);
                    void onDone(
                        supabase.rpc("rename_city", {
                            for_city_id: city.id,
                            new_name: name,
                            new_slug: slug,
                        }),
                        `This city is called ${name.trim()} now, and ${city.name} still finds it.`,
                    ).finally(() => setSaving(false));
                }}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="city-name">Name</Label>
                        <Input
                            id="city-name"
                            value={name}
                            maxLength={120}
                            onChange={(event) => setName(event.target.value)}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="city-slug">Address</Label>
                        <div className="flex items-center gap-1 text-sm text-brand-ink/65">
                            <span>/offers/</span>
                            <Input
                                id="city-slug"
                                value={slug}
                                maxLength={70}
                                onChange={(event) => setSlug(event.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {city.aliases.length > 0 && (
                    <p className="text-sm text-brand-ink/65">
                        Also answers to {city.aliases.join(", ")}.
                    </p>
                )}

                {changed && (
                    <Alert kind="warning">
                        <AlertTitle>The old address will keep working</AlertTitle>
                        <AlertDescription>
                            /offers/{city.slug} will send people here, and {city.name} will still match what a
                            business types. Pages and posters already printed don&apos;t change.
                        </AlertDescription>
                    </Alert>
                )}

                <Button variant="ink" type="submit" disabled={!changed || saving}>
                    {saving ? "Saving…" : "Save name"}
                </Button>
            </form>
        </Panel>
    );
}

function Councils({
    city,
    councils,
    others,
    onDone,
}: {
    city: AdminCity;
    councils: Council[];
    others: AdminCity[];
    onDone: Run;
}) {
    const supabase = createClient();
    const [merging, setMerging] = useState(false);
    const [from, setFrom] = useState("");
    const [splitting, setSplitting] = useState<Council | null>(null);
    const [working, setWorking] = useState(false);

    const mergePreview = usePreview(merging && from ? from : null, async () => {
        const { data } = await supabase
            .rpc("merge_city_preview", { from_city_id: from, into_city_id: city.id })
            .maybeSingle<{
                businesses: number;
                leads: number;
                areas_joining: number;
                areas_merging: number;
                councils: number;
                from_slug: string;
            }>();

        return data ?? null;
    });

    const source = others.find((row) => row.id === from);

    return (
        <Panel
            title="Councils in this city"
            describe="Every postcode in these councils comes here. Merge in another city to put two councils together."
            action={
                others.length > 0 && (
                    <Button type="button" variant="outline" onClick={() => setMerging(true)}>
                        Merge in another city
                    </Button>
                )
            }
        >
            <ul className="space-y-3">
                {councils.map((council) => (
                    <li
                        key={council.district_code}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-ink/10 p-4"
                    >
                        <div>
                            <p className="font-medium">{council.district_name}</p>
                            <p className="text-sm text-brand-ink/65">
                                {council.district_code} · {council.businesses}{" "}
                                {council.businesses === 1 ? "business" : "businesses"} · {council.leads}{" "}
                                {council.leads === 1 ? "lead" : "leads"}
                            </p>
                        </div>

                        {councils.length > 1 ? (
                            <Button type="button" variant="outline" size="sm" onClick={() => setSplitting(council)}>
                                Split it out
                            </Button>
                        ) : (
                            <p className="text-sm text-brand-ink/55">
                                The only council here, so it can&apos;t be split out.
                            </p>
                        )}
                    </li>
                ))}
            </ul>

            <Confirm
                open={merging}
                title={source ? `Merge ${source.name} into ${city.name}?` : `Merge a city into ${city.name}`}
                describe={
                    source
                        ? `Its council, areas, businesses and leads all move to ${city.name}, and ${source.name} goes.`
                        : "Pick the city whose councils should come here."
                }
                confirmLabel={`Merge into ${city.name}`}
                counts={
                    !from
                        ? []
                        : mergePreview === null
                            ? null
                            : [
                                { value: Number(mergePreview.businesses), label: "businesses move" },
                                { value: Number(mergePreview.leads), label: "leads move" },
                                {
                                    value: `${Number(mergePreview.areas_joining)} / ${Number(mergePreview.areas_merging)}`,
                                    label: "areas join / merge",
                                },
                            ]
                }
                footnote={
                    from && mergePreview
                        ? `Links to /offers/${mergePreview.from_slug} will go to ${city.name}, and ${source?.name} will still match what a business types.`
                        : undefined
                }
                working={working}
                onCancel={() => {
                    setMerging(false);
                    setFrom("");
                }}
                onConfirm={() => {
                    if (!from) return;
                    setWorking(true);
                    void onDone(
                        supabase.rpc("merge_city_into", { from_city_id: from, into_city_id: city.id }),
                        `${source?.name} is part of ${city.name} now.`,
                    )
                        .then((ok) => {
                            if (ok) {
                                setMerging(false);
                                setFrom("");
                            }
                        })
                        .finally(() => setWorking(false));
                }}
            >
                <div className="space-y-2">
                    <Label htmlFor="merge-from">City to merge in</Label>
                    <select
                        id="merge-from"
                        value={from}
                        onChange={(event) => setFrom(event.target.value)}
                        className="h-10 w-full rounded-md border border-brand-ink/15 bg-white px-2 text-sm"
                    >
                        <option value="">Choose a city</option>
                        {others.map((option) => (
                            <option key={option.id} value={option.id}>
                                {option.name} ({option.all_businesses} businesses)
                            </option>
                        ))}
                    </select>
                </div>
            </Confirm>

            <Confirm
                open={splitting !== null}
                title={`Give ${splitting?.district_name} its own city?`}
                describe={`Its businesses and leads leave ${city.name} and are filed under a new city named after the council.`}
                confirmLabel="Split it out"
                counts={
                    splitting
                        ? [
                            { value: splitting.businesses, label: "businesses move" },
                            { value: splitting.leads, label: "leads move" },
                        ]
                        : []
                }
                working={working}
                onCancel={() => setSplitting(null)}
                onConfirm={() => {
                    if (!splitting) return;
                    setWorking(true);
                    void onDone(
                        supabase.rpc("split_council_out", {
                            in_country: city.country,
                            in_district_code: splitting.district_code,
                        }),
                        `${splitting.district_name} has its own city now.`,
                    )
                        .then((ok) => {
                            if (ok) setSplitting(null);
                        })
                        .finally(() => setWorking(false));
                }}
            />
        </Panel>
    );
}

function SaysItsInPanel({ city, said, onDone }: { city: AdminCity; said: SaysItsIn[]; onDone: Run }) {
    const supabase = createClient();
    const [working, setWorking] = useState("");

    return (
        <Panel
            title="Says it's in"
            describe="Businesses filed here by their postcode that typed a different town. Their page shows their own words until you choose."
        >
            {said.length === 0 ? (
                <p className="text-sm text-brand-ink/65">
                    Nobody here has typed a town of their own. Nothing to decide.
                </p>
            ) : (
                <ul className="space-y-4">
                    {said.map((group) => (
                        <li key={group.town} className="rounded-2xl border border-brand-ink/10 p-4">
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium">
                                    {group.businesses}{" "}
                                    {Number(group.businesses) === 1 ? "business says" : "businesses say"}{" "}
                                    {group.town}
                                </p>

                                {group.is_already_an_area && (
                                    <Badge className="bg-brand-ink/5 text-brand-ink/70">
                                        {group.town} is already an area here
                                    </Badge>
                                )}
                            </div>

                            <ul className="mt-3 space-y-1 text-sm text-brand-ink/70">
                                {(group.examples ?? []).map((example) => (
                                    <li key={`${example.name}-${example.postcode}`}>
                                        {example.name} · {example.postcode ?? "no postcode"} ·{" "}
                                        {example.area ? `area given: ${example.area}` : "no area given"}
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-4 flex flex-wrap gap-2">
                                <Button variant="ink"
                                    type="button"
                                    size="sm"
                                    disabled={working === group.town}
                                    onClick={() => {
                                        setWorking(group.town);
                                        void onDone(
                                            supabase.rpc("make_town_an_area", {
                                                for_city_id: city.id,
                                                said: group.town,
                                            }),
                                            `${group.town} is an area of ${city.name} now.`,
                                        ).finally(() => setWorking(""));
                                    }}
                                >
                                    Make {group.town} their area
                                </Button>

                                {/* Only when everybody here says the same:
                                    renaming a city after what one business
                                    out of seven calls it is how a city
                                    gets the wrong name. */}
                                {group.every_business_here && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={working === group.town}
                                        onClick={() => {
                                            setWorking(group.town);
                                            void onDone(
                                                supabase.rpc("rename_city", {
                                                    for_city_id: city.id,
                                                    new_name: group.town,
                                                    new_slug: null,
                                                }),
                                                `This city is called ${group.town} now.`,
                                            ).finally(() => setWorking(""));
                                        }}
                                    >
                                        Rename this city to {group.town}
                                    </Button>
                                )}

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={working === group.town}
                                    onClick={() => {
                                        setWorking(group.town);
                                        void onDone(
                                            supabase.rpc("keep_town_as_given", {
                                                for_city_id: city.id,
                                                said: group.town,
                                            }),
                                            `They keep showing ${group.town}, and this group is off the list.`,
                                        ).finally(() => setWorking(""));
                                    }}
                                >
                                    Leave it
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}

function Areas({ areas, onDone }: { areas: AdminArea[]; onDone: Run }) {
    const supabase = createClient();
    const [renaming, setRenaming] = useState<AdminArea | null>(null);
    const [newName, setNewName] = useState("");
    const [merging, setMerging] = useState<{ from: AdminArea; into?: AdminArea } | null>(null);
    const [into, setInto] = useState("");
    const [working, setWorking] = useState(false);
    const [notTheSame, setNotTheSame] = useState<string[]>([]);

    const duplicates = possibleDuplicates(
        areas.map((area) => ({ ...area, businesses: Number(area.businesses), leads: Number(area.leads) })),
    ).filter((pair) => !notTheSame.includes(`${pair.from.id}:${pair.into.id}`));

    const target = merging?.into ?? areas.find((area) => area.id === into);

    const mergePreview = usePreview(merging && target ? `${merging.from.id}:${target.id}` : null, async () => {
        const { data } = await supabase
            .rpc("merge_area_preview", { from_area_id: merging!.from.id, into_area_id: target!.id })
            .maybeSingle<{ businesses: number; leads: number }>();

        return data ?? null;
    });

    return (
        <Panel
            title="Areas"
            describe="Businesses add these as they sign up. Rename or merge them; an old name keeps working in links and when someone types it."
        >
            {duplicates.length > 0 && (
                <div className="mb-5 space-y-3">
                    {duplicates.map((pair) => (
                        <Alert kind="warning" key={`${pair.from.id}:${pair.into.id}`}>
                            <AlertTitle>
                                Possible duplicate: {pair.from.name} → {pair.into.name}
                            </AlertTitle>
                            <AlertDescription>
                                <p>
                                    {Number(pair.from.businesses)}{" "}
                                    {Number(pair.from.businesses) === 1 ? "business" : "businesses"} and{" "}
                                    {Number(pair.from.leads)}{" "}
                                    {Number(pair.from.leads) === 1 ? "lead" : "leads"} would move.
                                    &ldquo;{pair.from.name}&rdquo; stays as an old name.
                                </p>

                                <span className="mt-3 flex flex-wrap gap-2">
                                    <Button variant="ink"
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            setMerging({ from: pair.from, into: pair.into });
                                            setInto(pair.into.id);
                                        }}
                                    >
                                        Merge
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setNotTheSame((current) => [
                                                ...current,
                                                `${pair.from.id}:${pair.into.id}`,
                                            ])
                                        }
                                    >
                                        Not the same
                                    </Button>
                                </span>
                            </AlertDescription>
                        </Alert>
                    ))}
                </div>
            )}

            {areas.length === 0 ? (
                <p className="text-sm text-brand-ink/65">
                    No areas yet. The next business to give one makes it.
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                        <thead className="text-left text-xs uppercase tracking-wide text-brand-ink/55">
                            <tr className="border-b border-brand-ink/10">
                                <th className="py-3 pr-4 font-semibold">Area</th>
                                <th className="py-3 pr-4 font-semibold">Businesses</th>
                                <th className="py-3 pr-4 font-semibold">Leads</th>
                                <th className="py-3 pr-4 font-semibold">Old names</th>
                                <th className="py-3 font-semibold">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {areas.map((area) => (
                                <tr key={area.id} className="border-b border-brand-ink/5 last:border-0">
                                    <td className="py-3 pr-4">
                                        <span className="font-medium">{area.name}</span>
                                        {area.reviewed_at === null && (
                                            <Badge className="ml-2 bg-brand-accent/25 text-brand-ink">New</Badge>
                                        )}
                                    </td>
                                    <td className="py-3 pr-4 text-brand-ink/70">{area.businesses}</td>
                                    <td className="py-3 pr-4 text-brand-ink/70">{area.leads}</td>
                                    <td className="py-3 pr-4 text-brand-ink/70">
                                        {area.aliases.length > 0 ? area.aliases.join(", ") : "—"}
                                    </td>
                                    <td className="py-3">
                                        <span className="flex flex-wrap gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setRenaming(area);
                                                    setNewName(area.name);
                                                }}
                                            >
                                                Rename
                                            </Button>

                                            {areas.length > 1 && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setMerging({ from: area });
                                                        setInto("");
                                                    }}
                                                >
                                                    Merge into…
                                                </Button>
                                            )}

                                            {area.reviewed_at === null && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="quiet"
                                                    onClick={() =>
                                                        void onDone(
                                                            supabase.rpc("mark_area_reviewed", {
                                                                for_area_id: area.id,
                                                            }),
                                                            `${area.name} looks right.`,
                                                        )
                                                    }
                                                >
                                                    Looks right
                                                </Button>
                                            )}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <Confirm
                open={renaming !== null}
                title={`Rename ${renaming?.name}?`}
                describe={`"${renaming?.name}" stays as an old name, so a business that types it still lands here.`}
                confirmLabel="Rename it"
                counts={[]}
                working={working}
                onCancel={() => setRenaming(null)}
                onConfirm={() => {
                    if (!renaming) return;
                    setWorking(true);
                    void onDone(
                        supabase.rpc("rename_area", { for_area_id: renaming.id, new_name: newName }),
                        `${renaming.name} is called ${newName.trim()} now.`,
                    )
                        .then((ok) => {
                            if (ok) setRenaming(null);
                        })
                        .finally(() => setWorking(false));
                }}
            >
                <div className="space-y-2">
                    <Label htmlFor="area-name">Name</Label>
                    <Input
                        id="area-name"
                        value={newName}
                        maxLength={100}
                        onChange={(event) => setNewName(event.target.value)}
                    />
                </div>
            </Confirm>

            <Confirm
                open={merging !== null}
                title={
                    target
                        ? `Merge ${merging?.from.name} into ${target.name}?`
                        : `Merge ${merging?.from.name} into another area`
                }
                describe={
                    target
                        ? `Its businesses and leads move, and "${merging?.from.name}" stays as an old name.`
                        : "Pick the area it should become part of."
                }
                confirmLabel="Merge them"
                counts={
                    !target
                        ? []
                        : mergePreview === null
                            ? null
                            : [
                                { value: Number(mergePreview.businesses), label: "businesses move" },
                                { value: Number(mergePreview.leads), label: "leads move" },
                            ]
                }
                working={working}
                onCancel={() => {
                    setMerging(null);
                    setInto("");
                }}
                onConfirm={() => {
                    if (!merging || !target) return;
                    setWorking(true);
                    void onDone(
                        supabase.rpc("merge_area_into", {
                            from_area_id: merging.from.id,
                            into_area_id: target.id,
                        }),
                        `${merging.from.name} is now part of ${target.name}, and "${merging.from.name}" still finds it.`,
                    )
                        .then((ok) => {
                            if (ok) {
                                setMerging(null);
                                setInto("");
                            }
                        })
                        .finally(() => setWorking(false));
                }}
            >
                {!merging?.into && (
                    <div className="space-y-2">
                        <Label htmlFor="merge-area-into">Area to merge into</Label>
                        <select
                            id="merge-area-into"
                            value={into}
                            onChange={(event) => setInto(event.target.value)}
                            className="h-10 w-full rounded-md border border-brand-ink/15 bg-white px-2 text-sm"
                        >
                            <option value="">Choose an area</option>
                            {areas
                                .filter((area) => area.id !== merging?.from.id)
                                .map((area) => (
                                    <option key={area.id} value={area.id}>
                                        {area.name} ({area.businesses} businesses)
                                    </option>
                                ))}
                        </select>
                    </div>
                )}
            </Confirm>
        </Panel>
    );
}

function PhotosAndCentre({ city, onDone }: { city: AdminCity; onDone: Run }) {
    const supabase = createClient();
    const [hero, setHero] = useState(city.hero_image_url ?? "");
    const [feature, setFeature] = useState(city.feature_image_url ?? "");
    const [latitude, setLatitude] = useState(city.latitude?.toString() ?? "");
    const [longitude, setLongitude] = useState(city.longitude?.toString() ?? "");

    return (
        <>
            <Panel
                title="Photos"
                describe="Optional. Without them, the city's pages use a plain stock photo, never another city's."
            >
                <form
                    className="space-y-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void onDone(
                            supabase.rpc("set_city_photos", {
                                for_city_id: city.id,
                                hero,
                                feature,
                            }),
                            `${city.name}'s photos are saved.`,
                        );
                    }}
                >
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="city-hero">Hero photo</Label>
                            <Input
                                id="city-hero"
                                value={hero}
                                placeholder="/images/home/hero.jpg"
                                onChange={(event) => setHero(event.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="city-feature">Feature photo</Label>
                            <Input
                                id="city-feature"
                                value={feature}
                                placeholder="/images/home/harbourside.jpg"
                                onChange={(event) => setFeature(event.target.value)}
                            />
                        </div>
                    </div>

                    <Button type="submit" variant="outline">
                        Save photos
                    </Button>
                </form>
            </Panel>

            <Panel
                title="Centre"
                describe="Used to spot visitors near the city. Set from the first business filed here, and within 15 km counts as nearby."
            >
                <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void onDone(
                            supabase.rpc("set_city_centre", {
                                for_city_id: city.id,
                                new_latitude: Number(latitude),
                                new_longitude: Number(longitude),
                            }),
                            `${city.name}'s centre has moved.`,
                        );
                    }}
                >
                    <div className="space-y-2">
                        <Label htmlFor="city-latitude">Latitude</Label>
                        <Input
                            id="city-latitude"
                            value={latitude}
                            className="w-36"
                            onChange={(event) => setLatitude(event.target.value)}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="city-longitude">Longitude</Label>
                        <Input
                            id="city-longitude"
                            value={longitude}
                            className="w-36"
                            onChange={(event) => setLongitude(event.target.value)}
                        />
                    </div>

                    <Button type="submit" variant="outline">
                        Move the centre
                    </Button>
                </form>
            </Panel>
        </>
    );
}

function HideCity({ city, onDone }: { city: AdminCity; onDone: Run }) {
    const supabase = createClient();
    const [hiding, setHiding] = useState(false);
    const [reason, setReason] = useState(city.hidden_reason ?? "");
    const [working, setWorking] = useState(false);

    if (city.hidden) {
        return (
            <Button
                type="button"
                variant="outline"
                onClick={() =>
                    void onDone(
                        supabase.rpc("show_city", { for_city_id: city.id }),
                        `${city.name} is back on the listings.`,
                    )
                }
            >
                Show this city again
            </Button>
        );
    }

    return (
        <>
            <Button type="button" variant="outline" onClick={() => setHiding(true)}>
                Hide this city
            </Button>

            <Confirm
                open={hiding}
                title={`Hide ${city.name}?`}
                describe={`It comes off the listings, the sitemap and llms.txt. The ${city.all_businesses === 1 ? "one business" : `${city.all_businesses} businesses`} there keep their pages, and new businesses can still join.`}
                confirmLabel="Hide it"
                counts={[]}
                working={working}
                onCancel={() => setHiding(false)}
                onConfirm={() => {
                    setWorking(true);
                    void onDone(
                        supabase.rpc("hide_city", { for_city_id: city.id, reason }),
                        `${city.name} is hidden.`,
                    )
                        .then((ok) => {
                            if (ok) setHiding(false);
                        })
                        .finally(() => setWorking(false));
                }}
            >
                <div className="space-y-2">
                    <Label htmlFor="hide-reason">Why? Only admins see this.</Label>
                    <Input
                        id="hide-reason"
                        value={reason}
                        maxLength={200}
                        onChange={(event) => setReason(event.target.value)}
                    />
                </div>
            </Confirm>
        </>
    );
}
