"use client";

import { useState } from "react";

import {
    HOURS_PATTERNS,
    patternOf,
    spreadHours,
    type DayValues,
    type HoursPattern,
} from "@/lib/business-hours";
import { ChoicePills, StepHeading } from "../setup-fields";

// Step 3 (mockups 174 and 182): where the door is, and when it is
// open, on one screen.
//
// The address keeps every field and rule the app already has --
// including address line 2, which the mockup leaves out and which is
// the difference between a flat above a shop and the shop.
//
// The hours keep every row the table already wants. The three
// patterns above them only fill those rows in faster; what is saved
// is the same seven either way.

export function HoursPatterns({
    days,
    onDays,
    each,
}: {
    days: DayValues[];
    onDays: (next: DayValues[]) => void;
    // What "Each day on its own" shows: the seven-day editor the app
    // already has. It was missing entirely here, so that third
    // button did nothing -- a place with different hours on a
    // Thursday had no way to say so.
    each: React.ReactNode;
}) {
    // Where they already are, so coming back to a page that has hours
    // lands on the button that describes them.
    const [pattern, setPattern] = useState<HoursPattern>(() => patternOf(days));
    const [weekday, setWeekday] = useState({
        opensAt: days[0]?.opensAt || "08:00",
        closesAt: days[0]?.closesAt || "17:00",
    });
    const [weekend, setWeekend] = useState({
        opensAt: days[5]?.opensAt || "09:00",
        closesAt: days[5]?.closesAt || "16:00",
    });

    function spread(next: HoursPattern, times = { weekday, weekend }) {
        setPattern(next);

        if (next !== "each") {
            onDays(spreadHours(next, times, days));
        }
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
                {/* The page above says "When are you open?" now that
                    the hours are step 4 (mockup 192), so this names the
                    section rather than repeating the question. */}
                <span className="font-heading text-[20px] font-extrabold">Your opening hours</span>
                <span className="text-[15px] text-[#A8A39A]">Pick the closest, then tweak.</span>
            </div>

            <ChoicePills
                label="How your week looks"
                options={HOURS_PATTERNS.map((one) => ({ value: one.id, label: one.label }))}
                value={pattern}
                onChange={(next) => spread(next)}
            />

            {pattern === "each" ? (
                each
            ) : (
                <div className="flex flex-col gap-3">
                    <TimeRow
                        label={pattern === "same" ? "Every day" : "Monday to Friday"}
                        times={weekday}
                        onTimes={(next) => {
                            setWeekday(next);
                            spread(pattern, { weekday: next, weekend });
                        }}
                    />

                    {pattern === "split" && (
                        <TimeRow
                            label="Saturday and Sunday"
                            times={weekend}
                            onTimes={(next) => {
                                setWeekend(next);
                                spread(pattern, { weekday, weekend: next });
                            }}
                        />
                    )}
                </div>
            )}
        </div>
    );
}

function TimeRow({
    label,
    times,
    onTimes,
}: {
    label: string;
    times: { opensAt: string; closesAt: string };
    onTimes: (next: { opensAt: string; closesAt: string }) => void;
}) {
    return (
        <div className="flex flex-wrap items-center gap-3">
            <span className="flex-1 text-[15px] font-semibold">{label}</span>

            <label className="flex items-center gap-2">
                <span className="sr-only">{label}: opens at</span>

                <input
                    type="time"
                    value={times.opensAt}
                    onChange={(event) => onTimes({ ...times, opensAt: event.target.value })}
                    className="min-h-11 rounded-[12px] border-2 border-[#4A463F] bg-[#151412] px-3 text-[15px] text-[#F4F0E6]"
                />
            </label>

            <span className="text-[15px] text-[#A8A39A]">to</span>

            <label className="flex items-center gap-2">
                <span className="sr-only">{label}: closes at</span>

                <input
                    type="time"
                    value={times.closesAt}
                    onChange={(event) => onTimes({ ...times, closesAt: event.target.value })}
                    className="min-h-11 rounded-[12px] border-2 border-[#4A463F] bg-[#151412] px-3 text-[15px] text-[#F4F0E6]"
                />
            </label>
        </div>
    );
}

export function WhereAndWhenHeading() {
    return (
        <StepHeading
            title="Where are you, and when?"
            blurb="So people can find the door, and find it open."
        />
    );
}
