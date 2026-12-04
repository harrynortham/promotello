"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BIO_ACCENTS, inkOn } from "@/lib/bio-sections";
import { siteUrl } from "@/lib/site";
import { chooseColour, chooseHandle } from "./handle-colour-actions";

// The two steps the restyle adds: the address they will put in a bio,
// and the colour that runs through everything.
//
// Both already have an answer before anybody is asked, which is why
// they exist. A handle is made from the business name by a trigger and
// a null accent means lime, so without being asked a business would
// never learn either was theirs to change.

function Card({ children }: { children: React.ReactNode }) {
    return (
        <div className="rounded-2xl border border-brand-ink/10 bg-white p-6 shadow-sm sm:p-8">
            {children}
        </div>
    );
}

export function HandleStep({
    businessId,
    handle,
    onDone,
}: {
    businessId: string;
    handle: string;
    onDone: () => void;
}) {
    const [value, setValue] = useState(handle);
    const [problem, setProblem] = useState<string | null>(null);
    const [saving, startSaving] = useTransition();

    // Shown as it will be read, which is the whole point of the step.
    const shown = siteUrl.replace(/^https?:\/\//, "");

    return (
        <Card>
            <div className="space-y-1.5">
                <Label htmlFor="handle">Your link</Label>
                <div className="flex items-center gap-1 rounded-lg border border-brand-ink/15 bg-brand-paper px-3 py-2">
                    <span className="shrink-0 text-sm text-brand-ink/60">{shown}/@</span>
                    <Input
                        id="handle"
                        value={value}
                        onChange={(event) => setValue(event.target.value.toLowerCase())}
                        maxLength={30}
                        className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                    />
                </div>
                <p className="text-sm leading-6 text-brand-ink/60">
                    Letters, numbers and hyphens. Change it later if you like — the old one keeps
                    working, so a poster you have already printed still does too.
                </p>
            </div>

            {problem && (
                <Alert kind="error" className="mt-5">
                    <AlertTitle>That one won&apos;t work</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button variant="primary"
                    type="button"
                    disabled={saving}
                    onClick={() =>
                        startSaving(async () => {
                            setProblem(null);
                            const result = await chooseHandle(businessId, value);

                            if (result.error) setProblem(result.error);
                            else onDone();
                        })
                    }
                >
                    {saving ? "Saving…" : value === handle ? "Keep this one" : "Use this one"}
                </Button>
            </div>
        </Card>
    );
}

export function ColourStep({
    businessId,
    chosen,
    onDone,
}: {
    businessId: string;
    chosen: string | null;
    onDone: () => void;
}) {
    const [value, setValue] = useState(chosen ?? BIO_ACCENTS[0].hex);
    const [problem, setProblem] = useState<string | null>(null);
    const [saving, startSaving] = useTransition();

    return (
        <Card>
            <fieldset>
                <legend className="sr-only">Your colour</legend>

                <div className="flex flex-wrap gap-2">
                    {BIO_ACCENTS.map((option) => (
                        <label
                            key={option.hex}
                            className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm ${
                                value === option.hex
                                    ? "border-brand-ink/40 bg-brand-paper"
                                    : "border-brand-ink/12"
                            }`}
                        >
                            <input
                                type="radio"
                                name="accent"
                                value={option.hex}
                                checked={value === option.hex}
                                onChange={() => setValue(option.hex)}
                                className="sr-only"
                            />
                            <span
                                aria-hidden="true"
                                className="size-5 rounded-full"
                                style={{ backgroundColor: option.hex }}
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            </fieldset>

            {/* What it will look like, rather than a description of it. */}
            <div
                className="mt-6 rounded-2xl px-5 py-4"
                style={{ backgroundColor: value, color: inkOn(value) }}
            >
                <p className="font-heading text-xl font-extrabold tracking-tight">Free pastry</p>
                <p className="text-sm opacity-75">This is how your offers will look.</p>
            </div>

            {problem && (
                <Alert kind="error" className="mt-5">
                    <AlertTitle>That didn&apos;t save</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <div className="mt-6">
                <Button variant="primary"
                    type="button"
                    disabled={saving}
                    onClick={() =>
                        startSaving(async () => {
                            setProblem(null);
                            const result = await chooseColour(businessId, value);

                            if (result.error) setProblem(result.error);
                            else onDone();
                        })
                    }
                >
                    {saving ? "Saving…" : "Use this colour"}
                </Button>
            </div>
        </Card>
    );
}
