"use client";

import { useState } from "react";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PostcodeCheck } from "@/lib/cities-admin";
import { DEFAULT_COUNTRY, normalisePostcode } from "@/lib/places/postcodes";
import { suggestAddress } from "@/lib/places/suggest-address";
import { createClient } from "@/utils/supabase/client";

// "Where does a postcode go?" (mockups 188 and 190).
//
// The useful half is the "why": which council the postcode is in, which
// city owns that council, and what area setup would offer. Somebody
// looking at a city they do not recognise needs the reason, not the
// answer.
//
// Five things it can say, and none of them is a failure of theirs, so
// none of them is drawn as an error. Only the two that are about the
// postcode itself are warnings; the rest are information.
export function PostcodeCheckPanel() {
    const [typed, setTyped] = useState("");
    const [checking, setChecking] = useState(false);
    const [result, setResult] = useState<{ postcode: string; check: PostcodeCheck } | null>(null);

    async function check() {
        const postcode = normalisePostcode(DEFAULT_COUNTRY, typed);

        if (!postcode) {
            setResult({
                postcode: typed.trim(),
                check: {
                    outcome: "not_found",
                    city_id: null,
                    city_slug: null,
                    city_name: null,
                    district_code: null,
                    district_name: null,
                    area_name: null,
                    sector: null,
                    businesses_in_sector: null,
                    unsupported_place: null,
                },
            });
            return;
        }

        setChecking(true);

        const supabase = createClient();

        // Looked up first, so a postcode nobody has asked about before can
        // be checked. The lookup keeps its own answer, so this is also how
        // a postcode gets into the cache by hand.
        const suggested = await suggestAddress(DEFAULT_COUNTRY, postcode).catch(() => null);

        if (suggested && !suggested.filled && suggested.reason === "unavailable") {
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
            <h2 className="font-heading text-xl font-extrabold">Where does a postcode go?</h2>

            <p className="mt-2 text-sm text-brand-ink/65">
                Type any postcode in Great Britain to see its city and area, and why.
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
                        maxLength={10}
                        placeholder="BS7 8AA"
                        className="max-w-48"
                        onChange={(event) => setTyped(event.target.value)}
                    />
                </div>

                <Button variant="ink" type="submit" disabled={checking || !typed.trim()}>
                    {checking ? "Checking…" : "Check"}
                </Button>
            </form>

            {result && <CheckResult postcode={result.postcode} check={result.check} />}
        </section>
    );
}

const empty: PostcodeCheck = {
    outcome: "unavailable",
    city_id: null,
    city_slug: null,
    city_name: null,
    district_code: null,
    district_name: null,
    area_name: null,
    sector: null,
    businesses_in_sector: null,
    unsupported_place: null,
};

function CheckResult({ postcode, check }: { postcode: string; check: PostcodeCheck }) {
    if (check.outcome === "found" || check.outcome === "would_make_a_city") {
        const made = check.outcome === "would_make_a_city";

        return (
            <Alert kind="info" className="mt-5">
                <AlertTitle>
                    {postcode} {made ? "would make a new city" : "lands in"}{" "}
                    <strong>{check.city_name}</strong>
                    {check.area_name && !made ? <> · {check.area_name}</> : null}
                    {made ? " · no areas yet" : null}
                </AlertTitle>

                <AlertDescription>
                    {made ? (
                        <>
                            No city has council {check.district_name} ({check.district_code}) yet. The first
                            business there makes it, and it shows up here as New.
                        </>
                    ) : (
                        <>
                            City: council {check.district_name} ({check.district_code}) belongs to it.
                            {check.area_name ? (
                                <>
                                    {" "}
                                    Area: {check.area_name} is what {check.businesses_in_sector}{" "}
                                    {check.businesses_in_sector === 1 ? "business" : "businesses"} in{" "}
                                    {check.sector} chose, so setup would pick it first.
                                </>
                            ) : (
                                <> No business in {check.sector} has given an area, so setup would leave it empty.</>
                            )}
                        </>
                    )}

                    {check.city_slug && (
                        <>
                            {" "}
                            <Link
                                href={`/admin/cities/${check.city_slug}`}
                                className="font-medium underline underline-offset-2"
                            >
                                Open {check.city_name}
                            </Link>
                        </>
                    )}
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
                    BT postcodes need a separate licence, so businesses there are turned away for now.
                </AlertDescription>
            </Alert>
        );
    }

    if (check.outcome === "not_found") {
        return (
            <Alert kind="warning" className="mt-5">
                <AlertTitle>{postcode} · not a postcode we can find</AlertTitle>
                <AlertDescription>
                    It may be brand new: the postcode list updates every three months. A business with it can
                    still save its address, and we file it the night after the postcode appears.
                </AlertDescription>
            </Alert>
        );
    }

    return (
        <Alert kind="info" className="mt-5">
            <AlertTitle>Check didn&apos;t run</AlertTitle>
            <AlertDescription>
                Couldn&apos;t reach the postcode service. Nothing has changed — try again in a minute.
            </AlertDescription>
        </Alert>
    );
}
