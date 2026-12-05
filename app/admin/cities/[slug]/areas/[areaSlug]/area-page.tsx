"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    moveLine,
    routeDescription,
    type AdminArea,
    type AdminAreaPage,
    type AreaBusiness,
    type AreaRoute,
    type RecentMove,
} from "@/lib/cities-admin";
import { createClient } from "@/utils/supabase/client";

// One area (mockup 195).
//
// The panel worth the page is "How businesses end up here". Three
// different things bring a business to an area, and only one of them
// is a choice somebody made:
//
//   the area's name, typed as their area
//   an old name of it, typed as their area -- what an alias is for
//   a name sorted as this area, typed as their town
//
// So only the third has buttons. The other two are the machine working,
// and a button that undid them would be a button that broke matching.

type City = { id: string; name: string };

export function AreaPage({
    area,
    routes,
    businesses,
    cities,
    siblings,
    moves,
}: {
    area: AdminAreaPage;
    routes: AreaRoute[];
    businesses: AreaBusiness[];
    cities: City[];
    siblings: AdminArea[];
    moves: RecentMove[];
}) {
    const supabase = createClient();
    const router = useRouter();
    const [problem, setProblem] = useState("");
    const [done, setDone] = useState("");
    const [working, start] = useTransition();

    const [name, setName] = useState(area.name);
    const [moving, setMoving] = useState<AreaRoute | null>(null);
    const [into, setInto] = useState("");
    const [mergeInto, setMergeInto] = useState("");
    const [toTown, setToTown] = useState("");

    function run(work: PromiseLike<{ error: { message: string } | null }>, said: string) {
        setProblem("");
        setDone("");

        start(async () => {
            const { error } = await work;

            if (error) {
                setProblem(error.message);
                return;
            }

            setDone(said);
            router.refresh();
        });
    }

    return (
        <div className="space-y-6">
            <nav className="text-[15px] text-brand-ink/65">
                <Link href="/admin/cities" className="underline-offset-4 hover:underline">
                    Towns and cities
                </Link>{" "}
                /{" "}
                <Link
                    href={`/admin/cities/${area.city_slug}`}
                    className="underline-offset-4 hover:underline"
                >
                    {area.city_name}
                </Link>{" "}
                / <span className="font-semibold text-brand-ink">{area.name}</span>
            </nav>

            <header className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-heading text-[40px] font-extrabold leading-none tracking-[-1px]">
                        {area.name}
                    </h1>

                    {area.reviewed_at === null && <Badge>New</Badge>}
                </div>

                <p className="text-brand-ink/65">
                    An area of {area.city_name} · {area.live_businesses} live{" "}
                    {area.live_businesses === 1 ? "business" : "businesses"} of{" "}
                    {area.all_businesses} · {area.leads}{" "}
                    {area.leads === 1 ? "lead" : "leads"} ·{" "}
                    <Link
                        href={`/businesses?city=${area.city_slug}&area=${area.slug}`}
                        className="underline underline-offset-2"
                    >
                        See it on the site
                    </Link>
                </p>
            </header>

            {problem && (
                <Alert kind="error">
                    <AlertTitle>That didn&rsquo;t go through</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            {done && (
                <Alert kind="success">
                    <AlertTitle>Done</AlertTitle>
                    <AlertDescription>{done}</AlertDescription>
                </Alert>
            )}

            {area.reviewed_at === null && (
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        busy={working}
                        onClick={() =>
                            run(
                                supabase.rpc("mark_area_reviewed", { for_area_id: area.id }),
                                `${area.name} looks right.`,
                            )
                        }
                    >
                        Looks right
                    </Button>
                </div>
            )}

            <Panel
                title="Name and address"
                describe="Old names still match when a business types them, and old links still work."
            >
                <div className="flex flex-wrap items-end gap-3">
                    <span className="flex flex-col gap-1">
                        <Label htmlFor="area-name">Name</Label>
                        <Input
                            id="area-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            className="min-h-11 w-64"
                        />
                    </span>

                    <span className="flex flex-col gap-1">
                        <Label htmlFor="area-slug">In links</Label>
                        <span
                            id="area-slug"
                            className="flex min-h-11 items-center rounded-[12px] bg-brand-paper px-3 text-[15px] text-brand-ink/70"
                        >
                            ?area={area.slug}
                        </span>
                    </span>

                    <Button
                        type="button"
                        variant="ink"
                        size="sm"
                        busy={working}
                        disabled={name.trim() === area.name || name.trim().length < 2}
                        onClick={() =>
                            run(
                                supabase.rpc("rename_area", {
                                    for_area_id: area.id,
                                    new_name: name.trim(),
                                }),
                                `This area is called ${name.trim()} now, and ${area.name} still matches.`,
                            )
                        }
                    >
                        Save
                    </Button>
                </div>

                {name.trim() !== area.name && name.trim().length > 1 && (
                    <p className="mt-3 text-[14px] text-brand-ink/65">
                        {area.name} becomes an old name, so a business that types it still lands
                        here.
                    </p>
                )}

                {area.aliases.length > 0 && (
                    <div className="mt-4">
                        <span className="text-[11px] font-semibold uppercase tracking-[1.2px] text-brand-ink/55">
                            Old names
                        </span>

                        <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
                            {area.aliases.map((alias) => (
                                <li
                                    key={alias}
                                    className="flex items-center gap-1 rounded-full bg-brand-paper px-3 py-1 text-[14px]"
                                >
                                    {alias}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </Panel>

            <Panel
                title="How businesses end up here"
                describe={`What they typed that brings them to ${area.name}.`}
            >
                {routes.length === 0 ? (
                    <Alert kind="info">
                        <AlertTitle>Nothing brings a business here yet</AlertTitle>

                        <AlertDescription>
                            Nobody has typed {area.name} as their area, and no town name is sorted
                            as it.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] border-collapse">
                            <thead className="text-left text-xs uppercase tracking-wide text-brand-ink/55">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Typed</th>
                                    <th className="px-4 py-3 font-semibold">As their</th>
                                    <th className="px-4 py-3 font-semibold">Businesses</th>
                                    <th className="px-4 py-3">
                                        <span className="sr-only">Actions</span>
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {routes.map((route) => (
                                    <tr
                                        key={`${route.kind}-${route.typed}-${route.district_code ?? ""}`}
                                        className="border-t border-brand-ink/10 text-sm"
                                    >
                                        <td className="px-4 py-3">
                                            <span className="font-medium">{route.typed}</span>

                                            {route.variants.length > 0 && (
                                                <span className="ml-2 text-[12px] text-brand-ink/55">
                                                    also{" "}
                                                    {route.variants
                                                        .map((one) => `“${one}”`)
                                                        .join(", ")}
                                                </span>
                                            )}

                                            {route.kind === "sorted_name" && (
                                                <span className="ml-2 text-[12px] text-brand-ink/55">
                                                    council {route.district_name}
                                                </span>
                                            )}
                                        </td>

                                        <td className="px-4 py-3 text-brand-ink/70">
                                            {routeDescription(route, area.city_name)}
                                        </td>

                                        <td className="px-4 py-3 text-brand-ink/70">
                                            {route.businesses}
                                        </td>

                                        <td className="px-4 py-3">
                                            {/* Only a sorted name is somebody's
                                                choice, so only it can be
                                                changed. An alias matching is the
                                                machine working. */}
                                            {route.kind === "sorted_name" && (
                                                <span className="flex flex-wrap gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setMoving(route);
                                                            setInto("");
                                                        }}
                                                    >
                                                        Move
                                                    </Button>

                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="quiet"
                                                        busy={working}
                                                        onClick={() =>
                                                            run(
                                                                supabase.rpc("unsort_town_name", {
                                                                    in_country: "GB",
                                                                    in_name_key: route.name_key,
                                                                    in_district_code:
                                                                        route.district_code,
                                                                }),
                                                                `“${route.typed}” is back on the list to sort.`,
                                                            )
                                                        }
                                                    >
                                                        Unsort
                                                    </Button>
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {moving && (
                    <div className="mt-4 flex flex-wrap items-end gap-3 rounded-[14px] bg-brand-paper p-4">
                        <span className="flex flex-col gap-1">
                            <Label htmlFor="route-into">
                                Move &ldquo;{moving.typed}&rdquo; to
                            </Label>

                            <select
                                id="route-into"
                                value={into}
                                onChange={(event) => setInto(event.target.value)}
                                className="min-h-11 rounded-[12px] border border-brand-ink/20 bg-white px-3 text-[15px]"
                            >
                                <option value="">Choose a town or city</option>
                                {cities.map((city) => (
                                    <option key={city.id} value={city.id}>
                                        {city.name}
                                    </option>
                                ))}
                            </select>
                        </span>

                        <Button
                            type="button"
                            variant="ink"
                            size="sm"
                            busy={working}
                            disabled={!into}
                            onClick={() => {
                                run(
                                    supabase.rpc("move_town_name", {
                                        in_country: "GB",
                                        in_name_key: moving.name_key,
                                        in_district_code: moving.district_code,
                                        in_city_id: into,
                                        in_area_id: null,
                                    }),
                                    `“${moving.typed}” goes somewhere else now, and its businesses with it.`,
                                );
                                setMoving(null);
                            }}
                        >
                            Move it
                        </Button>

                        <Button
                            type="button"
                            variant="quiet"
                            size="sm"
                            onClick={() => setMoving(null)}
                        >
                            Cancel
                        </Button>
                    </div>
                )}
            </Panel>

            <Panel
                title={`Businesses in ${area.name}`}
                describe={`${area.leads} ${area.leads === 1 ? "lead" : "leads"} in the pipeline.`}
            >
                {businesses.length === 0 ? (
                    <Alert kind="info">
                        <AlertTitle>Nobody here yet</AlertTitle>

                        <AlertDescription>
                            No business is filed in {area.name}. One that types it as its area will
                            be.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] border-collapse">
                            <thead className="text-left text-xs uppercase tracking-wide text-brand-ink/55">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Business</th>
                                    <th className="px-4 py-3 font-semibold">Street</th>
                                    <th className="px-4 py-3 font-semibold">Their page says</th>
                                    <th className="px-4 py-3 font-semibold">Page</th>
                                </tr>
                            </thead>

                            <tbody>
                                {businesses.map((business) => (
                                    <tr
                                        key={business.id}
                                        className="border-t border-brand-ink/10 text-sm"
                                    >
                                        <td className="px-4 py-3 font-medium">{business.name}</td>

                                        <td className="px-4 py-3 text-brand-ink/70">
                                            {/* A street kept private is never
                                                shown, here included
                                                (20270508090000). */}
                                            {business.street_private
                                                ? "Kept private"
                                                : business.street}
                                            {business.postcode && ` · ${business.postcode}`}
                                        </td>

                                        <td className="px-4 py-3 text-brand-ink/70">
                                            {[business.says_area, business.says_town]
                                                .filter(Boolean)
                                                .join(", ") || "—"}
                                        </td>

                                        <td className="px-4 py-3">
                                            {business.live ? (
                                                <Link
                                                    href={`/businesses/${business.slug}`}
                                                    className="font-medium underline underline-offset-2"
                                                >
                                                    Live
                                                </Link>
                                            ) : (
                                                <span className="text-brand-ink/55">Not live</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>

            {/* The same panel the town's page has, for the same
                reason: an area losing a shop is the half nobody would
                otherwise notice (20270519090000). */}
            <Panel
                title="Recent changes"
                describe={`Businesses that moved themselves in or out of ${area.name}.`}
            >
                {moves.length === 0 ? (
                    <p className="text-[14px] text-brand-ink/65">
                        Nothing has moved in or out. A business that retypes its area shows up
                        here.
                    </p>
                ) : (
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {moves.map((move) => (
                            <li
                                key={`${move.business_id}-${move.at}`}
                                className="text-sm"
                            >
                                <span className={move.joined ? "font-medium" : "text-brand-ink/70"}>
                                    {moveLine(move)}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            <Panel title="Move or merge this area" describe="Both keep the old name matching.">
                <div className="flex flex-col gap-4">
                    {siblings.length > 0 && (
                        <div className="flex flex-wrap items-end gap-3">
                            <span className="flex flex-col gap-1">
                                <Label htmlFor="merge-into">Merge into another area</Label>

                                <select
                                    id="merge-into"
                                    value={mergeInto}
                                    onChange={(event) => setMergeInto(event.target.value)}
                                    className="min-h-11 rounded-[12px] border border-brand-ink/20 bg-white px-3 text-[15px]"
                                >
                                    <option value="">Choose an area</option>
                                    {siblings.map((one) => (
                                        <option key={one.id} value={one.id}>
                                            {one.name}
                                        </option>
                                    ))}
                                </select>
                            </span>

                            <Button
                                type="button"
                                variant="ink"
                                size="sm"
                                busy={working}
                                disabled={!mergeInto}
                                onClick={() =>
                                    run(
                                        supabase.rpc("merge_area_into", {
                                            from_area_id: area.id,
                                            into_area_id: mergeInto,
                                        }),
                                        `${area.name} is one area with the other now, and still matches.`,
                                    )
                                }
                            >
                                Merge
                            </Button>
                        </div>
                    )}

                    <div className="flex flex-wrap items-end gap-3">
                        <span className="flex flex-col gap-1">
                            <Label htmlFor="area-to-town">Move to another town or city</Label>

                            <select
                                id="area-to-town"
                                value={toTown}
                                onChange={(event) => setToTown(event.target.value)}
                                className="min-h-11 rounded-[12px] border border-brand-ink/20 bg-white px-3 text-[15px]"
                            >
                                <option value="">Choose a town or city</option>
                                {cities
                                    .filter((city) => city.id !== area.city_id)
                                    .map((city) => (
                                        <option key={city.id} value={city.id}>
                                            {city.name}
                                        </option>
                                    ))}
                            </select>
                        </span>

                        <Button
                            type="button"
                            variant="ink"
                            size="sm"
                            busy={working}
                            disabled={!toTown}
                            onClick={() =>
                                run(
                                    supabase.rpc("move_area_to_city", {
                                        for_area_id: area.id,
                                        into_city_id: toTown,
                                    }),
                                    `${area.name} belongs to another town now, with its businesses.`,
                                )
                            }
                        >
                            Move
                        </Button>
                    </div>
                </div>
            </Panel>
        </div>
    );
}

function Panel({
    title,
    describe,
    children,
}: {
    title: string;
    describe?: string;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-[20px] border border-brand-ink/10 bg-[#FFFDF8] p-[22px]">
            <h2 className="font-heading text-[22px] font-extrabold">{title}</h2>

            {describe && (
                <p className="mt-1 max-w-[620px] text-[14px] text-brand-ink/65">{describe}</p>
            )}

            <div className="mt-4">{children}</div>
        </section>
    );
}
