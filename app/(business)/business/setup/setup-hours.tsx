"use client";

import { useState } from "react";

import {
    HOURS_PATTERNS,
    WEEK,
    patternOf,
    spreadHours,
    type DayValues,
    type HoursPattern,
} from "@/lib/business-hours";

// The hours as mockups 192 and 193 draw them: a row a line, a hairline
// between, the times as two chips, and a switch on the right.
//
// It replaces the cards with Open and Closed buttons that the old
// shared editor used. What is saved is unchanged -- the same seven
// rows, the same rule that closing cannot come before opening. The
// three patterns only fill those seven in faster.
//
// "Weekdays and weekends" shows three rows, not two: the mockup gives
// Saturday and Sunday a line each, because a place that shuts on a
// Sunday and not a Saturday is the common one.

type Group = { label: string; days: number[] };

function groupsFor(pattern: HoursPattern): Group[] {
    if (pattern === "same") return [{ label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] }];

    if (pattern === "split") {
        return [
            { label: "Monday to Friday", days: [0, 1, 2, 3, 4] },
            { label: "Saturday", days: [5] },
            { label: "Sunday", days: [6] },
        ];
    }

    return WEEK.map((day, index) => ({ label: day.name, days: [index] }));
}

export function SetupHours({
    days,
    onDays,
    errors,
    revalidate,
}: {
    days: DayValues[];
    onDays: (next: DayValues[]) => void;
    // One message per day, from the form that owns the week. Typed
    // loosely on purpose: react-hook-form's error shape for an array
    // of refined objects is a Merge of three generics, and naming it
    // here would tie this component to that library's internals.
    errors?: ({ opensAt?: { message?: string }; closesAt?: { message?: string }; status?: { message?: string } } | undefined)[];
    revalidate: boolean;
}) {
    // Where they already are, so coming back to a page that has hours
    // lands on the button that describes them.
    const [pattern, setPattern] = useState<HoursPattern>(() => patternOf(days));

    function choosePattern(next: HoursPattern) {
        setPattern(next);

        if (next === "each") return;

        // Seeded from what is already there, then edited a row at a
        // time below -- so switching pattern never loses a time that
        // was already typed.
        onDays(
            spreadHours(
                next,
                {
                    weekday: {
                        opensAt: days[0]?.opensAt || "08:00",
                        closesAt: days[0]?.closesAt || "17:00",
                    },
                    weekend: {
                        opensAt: days[5]?.opensAt || "09:00",
                        closesAt: days[5]?.closesAt || "16:00",
                    },
                },
                days,
            ),
        );
    }

    function write(group: Group, patch: Partial<DayValues>) {
        onDays(days.map((day, index) => (group.days.includes(index) ? { ...day, ...patch } : day)));
    }

    const groups = groupsFor(pattern);

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2.5">
                <div className="flex flex-col gap-1">
                    <span className="text-[14px] font-semibold">Your opening hours</span>
                    <span className="text-[14px] leading-[1.45] text-[#A8A39A]">
                        Pick the closest, then tweak.
                    </span>
                </div>

                <div role="group" aria-label="Opening pattern" className="flex flex-wrap gap-2">
                    {HOURS_PATTERNS.map((one) => {
                        const on = pattern === one.id;

                        return (
                            <button
                                key={one.id}
                                type="button"
                                aria-pressed={on}
                                onClick={() => choosePattern(one.id)}
                                className={`min-h-11 cursor-pointer rounded-full border-2 px-4 font-sans text-[15px] font-semibold ${
                                    on
                                        ? "border-[#F4F0E6] bg-[#F4F0E6] text-[#151412]"
                                        : "border-[#4A463F] bg-transparent text-[#F4F0E6]"
                                }`}
                            >
                                {one.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <ul className="m-0 list-none p-0">
                {groups.map((group) => {
                    const first = days[group.days[0]];
                    const open = first?.status === "open";
                    const problem = revalidate
                        ? group.days
                              .map((index) => errors?.[index])
                              .map((one) => one?.closesAt?.message ?? one?.status?.message)
                              .find(Boolean)
                        : undefined;

                    return (
                        <li key={group.label} className="border-t border-[#3A3731]">
                            <div className="flex flex-wrap items-center gap-2.5 py-2.5">
                                <span className="flex-1 text-[15px] font-semibold">{group.label}</span>

                                {open ? (
                                    <>
                                        <TimeChip
                                            label={`${group.label}: opens at`}
                                            value={first?.opensAt ?? ""}
                                            onChange={(opensAt) => write(group, { opensAt })}
                                        />

                                        <span className="text-[#A8A39A]">to</span>

                                        <TimeChip
                                            label={`${group.label}: closes at`}
                                            value={first?.closesAt ?? ""}
                                            onChange={(closesAt) => write(group, { closesAt })}
                                        />
                                    </>
                                ) : (
                                    <span className="text-[14px] leading-[1.45] text-[#A8A39A]">
                                        {first?.status === "closed" ? "Closed" : "Not set yet"}
                                    </span>
                                )}

                                <Switch
                                    label={`${group.label} open`}
                                    checked={open}
                                    onChange={(next) =>
                                        write(group, {
                                            status: next ? "open" : "closed",
                                            opensAt: first?.opensAt || "09:00",
                                            closesAt: first?.closesAt || "17:00",
                                        })
                                    }
                                />
                            </div>

                            {problem && (
                                <p className="pb-2.5 text-[14px] text-[#FF6B4A]">{problem}</p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function TimeChip({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (next: string) => void;
}) {
    return (
        <input
            type="time"
            aria-label={label}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="rounded-[10px] border-2 border-[#4A463F] bg-[#151412] px-3 py-2 font-sans text-[15px] font-semibold text-[#F4F0E6] [color-scheme:dark]"
        />
    );
}

// A real switch, not a checkbox wearing one: the mockup draws the
// state in the track and the knob, and a screen reader is told through
// role and aria-checked.
function Switch({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (next: boolean) => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={`relative h-[26px] w-11 flex-none cursor-pointer rounded-full transition-colors ${
                checked ? "bg-brand-accent" : "bg-[#4A463F]"
            }`}
        >
            <span
                className={`absolute top-[3px] size-5 rounded-full transition-all ${
                    checked ? "left-[21px] bg-[#151412]" : "left-[3px] bg-[#F4F0E6]"
                }`}
            />
        </button>
    );
}
