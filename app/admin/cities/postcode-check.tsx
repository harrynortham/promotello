"use client";

import { useState } from "react";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PostcodeCheck, SortedNameNearby } from "@/lib/cities-admin";
import { DEFAULT_COUNTRY, normalisePostcode } from "@/lib/places/postcodes";
import { createClient } from "@/utils/supabase/client";

import { learnPostcode } from "./actions";

// "Check a postcode" (mockups 188 and 190).
//
// The useful half is the "why": which built-up area and council the
// postcode is in, and which names are already sorted around there. A
// name is what files a business now, so "where would a business here
// go" is answered by the names, not by the council.
//
// Five things it can say, and none of them is a failure of theirs, so
// none of them is drawn as an error. Only the two that are about the
// postcode itself are warnings; the rest are information.

const empty: PostcodeCheck = {
    outcome: "unavailable",
    built_up_area: null,
    travel_to_work_area: null,
    district_code: null,
    district_name: null,
    sector: null,
    names: null,
    unsupported_place: null,
};

export function PostcodeCheckPanel() {
    const [typed, setTyped] = useState("");
    const [checking, setChecking] = useState(false);
    const [result, setResult] = useState<{ postcode: string; check: PostcodeCheck } | null>(null);

    async function check() {
        const postcode = normalisePostcode(DEFAULT_COUNTRY, typed);

        if (!postcode) {
            setResult({ postcode: typed.trim(), check: { ...empty, outcome: "not_found" } });
            return;
        }

        setChecking(true);

        const supabase = createClient();

        // Looked up first, so a postcode nobody has asked about before
        // can be checked. The lookup keeps its own answer, so this is
        // also how a postcode gets into the cache by hand.
        const learned = await learnPostcode(postcode).catch(() => null);

        if (learned?.reached === false) {
            setResult({ postcode, check: { ...empty, outcome: "unavailable" } });
            setChecking(false);
            return;
        }

        const { data, error } = await supabase
            .rpc("postcode_check", { in_country: DEFAULT_COUNTRY, full_postcode: postcode })
            .maybeSingle<PostcodeCheck>();

        setResult({
            postcode,
            check: data && !error ? data : { ...empty, outcome: "unavailable" },
        });
        setChecking(false);
    }

    return (
        <section className="rounded-3xl border border-brand-ink/10 bg-white p-6">
            <h2 className="font-heading text-xl font-extrabold">Check a postcode</h2>

            <p className="mt-2 text-sm text-brand-ink/65">
                See what the lookup says about it, and where the names already sorted there go.
            </p>

            <form
                className="mt-4 flex flex-wrap items-end gap-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    void check();
                }}
            >
                <div className="space-y-2">
                    <Label htmlFor="check-postcode">Postcode</Label>

                    <Input
                        id="check-postcode"
                        value={typed}
                        placeholder="BS15 8LZ"
                        onChange={(event) => setTyped(event.target.value)}
                        className="w-48"
                    />
                </div>

                <Button type="submit" variant="ink" size="sm" busy={checking} disabled={!typed.trim()}>
                    Check
                </Button>
            </form>

            {result && <CheckResult postcode={result.postcode} check={result.check} />}
        </section>
    );
}

// "Kingswood → Bristol, area Hanham (3)", as the mockup lists them.
function NameLine({ name }: { name: SortedNameNearby }) {
    return (
        <li>
            {name.typed} →{" "}
            <Link
                href={`/admin/cities/${name.city_slug}`}
                className="font-medium underline underline-offset-2"
            >
                {name.city_name}
            </Link>
            {name.area_name && `, area ${name.area_name}`} ({name.businesses})
        </li>
    );
}

function CheckResult({ postcode, check }: { postcode: string; check: PostcodeCheck }) {
    const where = (
        <>
            Built-up area {check.built_up_area ?? "none"} · travel-to-work area{" "}
            {check.travel_to_work_area ?? "none"} · council {check.district_name}
        </>
    );

    if (check.outcome === "found") {
        return (
            <Alert kind="info" className="mt-5">
                <AlertTitle>{postcode}</AlertTitle>

                <AlertDescription>
                    {where}

                    <span className="mt-3 block font-semibold">Names sorted around here</span>

                    <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
                        {(check.names ?? []).map((name) => (
                            <NameLine key={`${name.typed}-${name.city_slug}`} name={name} />
                        ))}
                    </ul>
                </AlertDescription>
            </Alert>
        );
    }

    if (check.outcome === "nothing_sorted") {
        return (
            <Alert kind="info" className="mt-5">
                <AlertTitle>{postcode} · nothing sorted around here yet</AlertTitle>

                <AlertDescription>
                    {where}
                    {". "}A business here goes on{" "}
                    <Link
                        href="/admin/cities/to-sort"
                        className="font-medium underline underline-offset-2"
                    >
                        To sort
                    </Link>{" "}
                    until you place the name it types. Its page works meanwhile.
                </AlertDescription>
            </Alert>
        );
    }

    if (check.outcome === "unsupported") {
        return (
            <Alert kind="warning" className="mt-5">
                <AlertTitle>
                    {postcode} · {check.unsupported_place}, not yet
                </AlertTitle>

                <AlertDescription>
                    BT postcodes need a separate licence, so businesses there are turned away for
                    now.
                </AlertDescription>
            </Alert>
        );
    }

    if (check.outcome === "not_found") {
        return (
            <Alert kind="warning" className="mt-5">
                <AlertTitle>{postcode} · not a postcode we can find</AlertTitle>

                <AlertDescription>
                    It may be brand new: the postcode list updates every three months. A business
                    with it still saves, and it&rsquo;s looked up again each night.
                </AlertDescription>
            </Alert>
        );
    }

    return (
        <Alert kind="info" className="mt-5">
            <AlertTitle>Check didn&apos;t run</AlertTitle>

            <AlertDescription>
                Couldn&apos;t reach the postcode service. Nothing has changed &mdash; try again in
                a minute.
            </AlertDescription>
        </Alert>
    );
}
