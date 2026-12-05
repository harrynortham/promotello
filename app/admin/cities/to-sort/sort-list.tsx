"use client";

import { useState, useTransition } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ToSortCard } from "@/lib/to-sort";

import { acceptSuggestions, makeTownFor, putManyIn, putNameIn } from "./actions";

// The cards on To sort (mockup 194), and the two ways to do several at
// once (docs/UK-WIDE-SORTING.md, addition 3).
//
// Nothing is filed by a suggestion. Every button here is somebody
// deciding, and "Accept all suggestions" shows what it would do before
// it does any of it.

type City = { id: string; name: string };

const idOf = (card: ToSortCard) => `${card.name_key}::${card.district_code}`;

export function SortList({ cards, cities }: { cards: ToSortCard[]; cities: City[] }) {
    const [ticked, setTicked] = useState<string[]>([]);
    const [problem, setProblem] = useState("");
    const [preview, setPreview] = useState<ToSortCard[] | null>(null);
    const [working, start] = useTransition();

    const withSuggestions = cards.filter((card) => card.suggestion);

    function run(work: () => Promise<{ error: string | null }>) {
        setProblem("");
        start(async () => {
            const { error } = await work();

            if (error) setProblem(error);
            else {
                setTicked([]);
                setPreview(null);
            }
        });
    }

    return (
        <div className="flex flex-col gap-4">
            {problem && (
                <Alert kind="error">
                    <AlertTitle>That didn&rsquo;t go through</AlertTitle>
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            {withSuggestions.length >= 2 && !preview && (
                <div>
                    <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={() => setPreview(withSuggestions)}
                    >
                        Accept all suggestions
                    </Button>
                </div>
            )}

            {/* Nothing moves until this is confirmed. One line per
                name, and a total, so the size of it is plain. */}
            {preview && (
                <Alert kind="warning">
                    <AlertTitle>
                        {preview.length} names, {preview.reduce((all, card) => all + card.businesses.length, 0)}{" "}
                        businesses
                    </AlertTitle>
                    <AlertDescription>
                        <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
                            {preview.map((card) => (
                                <li key={idOf(card)}>
                                    {card.name} →{" "}
                                    {card.suggestion?.kind === "new"
                                        ? `a new town, ${card.suggestion.name}`
                                        : card.suggestion?.kind === "area"
                                            ? `${card.suggestion.city_name}, area ${card.suggestion.area_name}`
                                            : card.suggestion?.city_name}
                                    , {card.businesses.length}{" "}
                                    {card.businesses.length === 1 ? "business" : "businesses"}
                                </li>
                            ))}
                        </ul>

                        <span className="mt-3 flex flex-wrap gap-2">
                            <Button
                                variant="ink"
                                size="sm"
                                type="button"
                                busy={working}
                                onClick={() =>
                                    run(() =>
                                        acceptSuggestions(
                                            preview.map((card) => ({
                                                nameKey: card.name_key,
                                                districtCode: card.district_code,
                                                exampleName: card.name,
                                                cityId:
                                                    card.suggestion?.kind === "new"
                                                        ? null
                                                        : (card.suggestion?.city_id ?? null),
                                                areaId:
                                                    card.suggestion?.kind === "area"
                                                        ? card.suggestion.area_id
                                                        : null,
                                                newName:
                                                    card.suggestion?.kind === "new"
                                                        ? card.suggestion.name
                                                        : null,
                                            })),
                                        ),
                                    )
                                }
                            >
                                Accept all
                            </Button>

                            <Button
                                variant="outline"
                                size="sm"
                                type="button"
                                onClick={() => setPreview(null)}
                            >
                                Cancel
                            </Button>
                        </span>
                    </AlertDescription>
                </Alert>
            )}

            {ticked.length > 0 && !preview && (
                <BulkBar
                    count={ticked.length}
                    cities={cities}
                    working={working}
                    onClear={() => setTicked([])}
                    onPutIn={(cityId) =>
                        run(() =>
                            putManyIn(
                                cards
                                    .filter((card) => ticked.includes(idOf(card)))
                                    .map((card) => ({
                                        nameKey: card.name_key,
                                        districtCode: card.district_code,
                                        exampleName: card.name,
                                    })),
                                cityId,
                            ),
                        )
                    }
                    onEachItsOwn={() =>
                        run(async () => {
                            for (const card of cards.filter((one) => ticked.includes(idOf(one)))) {
                                const { error } = await makeTownFor(
                                    card.name_key,
                                    card.district_code,
                                    card.name,
                                );

                                if (error) return { error };
                            }

                            return { error: null };
                        })
                    }
                />
            )}

            {cards.map((card) => (
                <Card
                    key={idOf(card)}
                    card={card}
                    cities={cities}
                    working={working}
                    ticked={ticked.includes(idOf(card))}
                    onTick={(on) =>
                        setTicked((current) =>
                            on
                                ? [...current, idOf(card)]
                                : current.filter((one) => one !== idOf(card)),
                        )
                    }
                    onRun={run}
                />
            ))}
        </div>
    );
}

// Drawn from the mockup's own dark panel rather than a new look: ink,
// the same radius as a card, and the buttons the rest of the admin
// uses on ink.
function BulkBar({
    count,
    cities,
    working,
    onClear,
    onPutIn,
    onEachItsOwn,
}: {
    count: number;
    cities: City[];
    working: boolean;
    onClear: () => void;
    onPutIn: (cityId: string) => void;
    onEachItsOwn: () => void;
}) {
    const [cityId, setCityId] = useState("");

    return (
        <div className="sticky top-5 z-10 flex flex-wrap items-center gap-3 rounded-[20px] bg-brand-ink px-5 py-4 text-brand-paper">
            <span className="font-heading text-[17px] font-extrabold">
                Put {count} in…
            </span>

            <select
                aria-label="Town or city"
                value={cityId}
                onChange={(event) => setCityId(event.target.value)}
                className="min-h-11 rounded-[12px] border-2 border-[#4A463F] bg-[#151412] px-3 text-[15px] font-semibold text-brand-paper [color-scheme:dark]"
            >
                <option value="">Choose a town or city</option>
                {cities.map((city) => (
                    <option key={city.id} value={city.id}>
                        {city.name}
                    </option>
                ))}
            </select>

            <Button
                variant="primary"
                size="sm"
                type="button"
                busy={working}
                disabled={!cityId}
                onClick={() => onPutIn(cityId)}
            >
                Put them in
            </Button>

            <Button variant="onInk" size="sm" type="button" busy={working} onClick={onEachItsOwn}>
                New town or city for each
            </Button>

            <Button variant="quietOnInk" size="sm" type="button" onClick={onClear}>
                Clear
            </Button>
        </div>
    );
}

function Card({
    card,
    cities,
    working,
    ticked,
    onTick,
    onRun,
}: {
    card: ToSortCard;
    cities: City[];
    working: boolean;
    ticked: boolean;
    onTick: (on: boolean) => void;
    onRun: (work: () => Promise<{ error: string | null }>) => void;
}) {
    const [choosing, setChoosing] = useState(false);
    const [naming, setNaming] = useState(false);
    const [name, setName] = useState(card.name);
    const [cityId, setCityId] = useState("");

    const suggestion = card.suggestion;

    return (
        <article className="flex flex-col gap-3.5 rounded-[20px] border border-brand-ink/10 bg-[#FFFDF8] p-[22px]">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span className="flex items-center gap-3">
                    <input
                        type="checkbox"
                        checked={ticked}
                        onChange={(event) => onTick(event.target.checked)}
                        aria-label={`Choose ${card.name}`}
                        className="size-4 accent-brand-ink"
                    />

                    <h2 className="font-heading text-[26px] font-extrabold">{card.name}</h2>
                </span>

                <span className="text-[14px] text-[#5F5A51]">
                    {card.variants.length > 0 && (
                        <>also typed as {card.variants.map((one) => `"${one}"`).join(", ")} · </>
                    )}
                    council {card.district_name}
                </span>
            </div>

            <p className="m-0 text-[14px] leading-[1.6]">
                <b>
                    {card.businesses.length}{" "}
                    {card.businesses.length === 1 ? "business" : "businesses"}
                    {card.leads > 0 && `, ${card.leads} leads`}:
                </b>{" "}
                {card.businesses
                    .slice(0, 6)
                    .map((one) => `${one.name}${one.postcode ? ` (${one.postcode})` : ""}`)
                    .join(", ")}
                {card.businesses.length > 6 && ` and ${card.businesses.length - 6} more`}
            </p>

            {/* A business that was filed somewhere until it retyped its
                town. Worth saying under the name, because this card is
                not a new shop arriving -- it is one that has left a
                listing, and somebody may want to know why before
                putting it back (20270519090000). */}
            {card.businesses
                .filter((one) => one.moved_from)
                .map((one) => (
                    <p key={`${one.name}-moved`} className="m-0 text-[14px] text-[#5F5A51]">
                        {one.name} moved from {one.moved_from}
                    </p>
                ))}

            {/* The same name under another council is a separate
                choice, and looks like one already made. warning: it is
                off and the person can fix it by reading it. */}
            {card.elsewhere && (
                <Alert kind="warning">
                    <AlertTitle>Not the {card.elsewhere.example_name} you put in {card.elsewhere.city_name}</AlertTitle>
                    <AlertDescription>
                        That one is in {card.elsewhere.district_name}; this one is in{" "}
                        {card.district_name}, so it&rsquo;s a separate choice.
                    </AlertDescription>
                </Alert>
            )}

            {suggestion && (
                <div className="rounded-[14px] bg-brand-paper px-3.5 py-3 text-[14px] leading-[1.5]">
                    <b>
                        Suggested:{" "}
                        {suggestion.kind === "new"
                            ? `a new town, ${suggestion.name}`
                            : suggestion.kind === "area"
                                ? `${suggestion.city_name}, area ${suggestion.area_name}`
                                : suggestion.city_name}
                        .
                    </b>{" "}
                    {suggestion.why}
                </div>
            )}

            <div className="flex flex-wrap gap-2">
                {suggestion && suggestion.kind !== "new" && (
                    <Button
                        variant="ink"
                        size="sm"
                        type="button"
                        busy={working}
                        onClick={() =>
                            onRun(() =>
                                putNameIn(
                                    card.name_key,
                                    card.district_code,
                                    suggestion.city_id,
                                    card.name,
                                    suggestion.kind === "area" ? suggestion.area_id : null,
                                ),
                            )
                        }
                    >
                        {suggestion.kind === "area"
                            ? `${suggestion.city_name}, area ${suggestion.area_name}`
                            : `Put in ${suggestion.city_name}`}
                    </Button>
                )}

                {suggestion?.kind === "new" && (
                    <Button
                        variant="ink"
                        size="sm"
                        type="button"
                        busy={working}
                        onClick={() => setNaming(true)}
                    >
                        Make {suggestion.name}
                    </Button>
                )}

                <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => setChoosing((on) => !on)}
                >
                    Choose another…
                </Button>

                {suggestion?.kind !== "new" && (
                    <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={() => setNaming((on) => !on)}
                    >
                        New town or city
                    </Button>
                )}
            </div>

            {choosing && (
                <div className="flex flex-wrap items-end gap-2">
                    <span className="flex flex-col gap-1">
                        <Label htmlFor={`city-${card.name_key}`}>Town or city</Label>
                        <select
                            id={`city-${card.name_key}`}
                            value={cityId}
                            onChange={(event) => setCityId(event.target.value)}
                            className="min-h-11 rounded-[12px] border border-brand-ink/20 bg-white px-3 text-[15px]"
                        >
                            <option value="">Choose one</option>
                            {cities.map((city) => (
                                <option key={city.id} value={city.id}>
                                    {city.name}
                                </option>
                            ))}
                        </select>
                    </span>

                    <Button
                        variant="ink"
                        size="sm"
                        type="button"
                        busy={working}
                        disabled={!cityId}
                        onClick={() =>
                            onRun(() =>
                                putNameIn(card.name_key, card.district_code, cityId, card.name),
                            )
                        }
                    >
                        Put it in
                    </Button>
                </div>
            )}

            {naming && (
                <div className="flex flex-wrap items-end gap-2">
                    <span className="flex flex-col gap-1">
                        {/* Editable, because "bristol" is what somebody
                            typed and "Bristol" is what every page will
                            show from here. */}
                        <Label htmlFor={`name-${card.name_key}`}>Name it</Label>
                        <Input
                            id={`name-${card.name_key}`}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            className="min-h-11 max-w-64"
                        />
                    </span>

                    <Button
                        variant="ink"
                        size="sm"
                        type="button"
                        busy={working}
                        onClick={() =>
                            onRun(() => makeTownFor(card.name_key, card.district_code, name))
                        }
                    >
                        Make {name.trim() || card.name}
                    </Button>
                </div>
            )}
        </article>
    );
}
