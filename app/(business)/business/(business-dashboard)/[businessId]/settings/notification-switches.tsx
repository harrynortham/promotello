"use client";

import { useState } from "react";
import { FiCheck } from "react-icons/fi";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/utils/supabase/client";

// The three the product actually sends (20261030090000). The mockup
// draws five, two of which do not exist -- a weekly round-up and
// "tips and new features" -- and a switch for an email nobody sends
// is a promise the product does not keep (docs/restyle/DESIGN.md).

export type NotificationSettings = {
    daily_summary_enabled: boolean;
    offer_fully_claimed_enabled: boolean;
    low_inventory_enabled: boolean;
    low_inventory_threshold: number;
};

type Key = "daily_summary_enabled" | "offer_fully_claimed_enabled" | "low_inventory_enabled";

const rows: { key: Key; label: string; when: string }[] = [
    {
        key: "offer_fully_claimed_enabled",
        label: "An offer is fully claimed",
        when: "As it happens, to every owner and admin",
    },
    {
        key: "low_inventory_enabled",
        label: "An offer is running low",
        when: "As it happens, once it reaches the number below",
    },
    {
        key: "daily_summary_enabled",
        label: "Your day in numbers",
        when: "Once a day, and only when there is something to report",
    },
];

export function NotificationSwitches({
    businessId,
    initial,
}: {
    businessId: string;
    initial: NotificationSettings;
}) {
    const [settings, setSettings] = useState(initial);
    const [saved, setSaved] = useState<Key | "threshold" | null>(null);
    const [failed, setFailed] = useState<string | null>(null);

    async function save(patch: Partial<NotificationSettings>, flag: Key | "threshold") {
        const was = settings;
        const next = { ...settings, ...patch };

        // Moved before the write, so the switch answers the finger
        // rather than the network. Put back if the write fails.
        setSettings(next);
        setSaved(null);
        setFailed(null);

        const { error } = await createClient()
            .from("business_notification_settings")
            .upsert({ business_id: businessId, ...next }, { onConflict: "business_id" });

        if (error) {
            setSettings(was);
            setFailed("That didn't save. Try again.");
            return;
        }

        setSaved(flag);
        setTimeout(() => setSaved((still) => (still === flag ? null : still)), 2500);
    }

    return (
        <div className="flex flex-col">
            {rows.map((row, index) => (
                <div
                    key={row.key}
                    className={`flex items-start justify-between gap-5 py-4 ${
                        index > 0 ? "border-t border-brand-paper/10" : ""
                    }`}
                >
                    <div className="min-w-0">
                        <Label htmlFor={row.key} className="text-[15px] font-semibold text-brand-paper">
                            {row.label}
                        </Label>
                        <p className="mt-1 text-sm leading-6 text-[#A8A39A]">{row.when}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                        {saved === row.key && (
                            <span
                                role="status"
                                className="inline-flex items-center gap-1 text-sm text-brand-accent"
                            >
                                <FiCheck aria-hidden="true" className="size-4" />
                                Saved
                            </span>
                        )}

                        {/* The dashboard's switch: 56 by 30, lime
                            with an ink knob (docs/restyle/mockups/74). */}
                        <Switch
                            size="lg"
                            id={row.key}
                            checked={settings[row.key]}
                            onCheckedChange={(checked) => save({ [row.key]: checked }, row.key)}
                        />
                    </div>
                </div>
            ))}

            {/* Not a switch: the number the one above is measured
                against. Hidden when that switch is off, because a
                threshold for an email nobody gets is furniture. */}
            {settings.low_inventory_enabled && (
                <div className="flex flex-wrap items-center gap-3 border-t border-brand-paper/10 py-4">
                    <Label htmlFor="low-inventory-threshold" className="text-sm text-[#D9D4C8]">
                        Tell me when an offer has this many left
                    </Label>

                    <input
                        id="low-inventory-threshold"
                        type="number"
                        min={1}
                        step={1}
                        defaultValue={settings.low_inventory_threshold}
                        onBlur={(event) => {
                            const value = Number(event.target.value);

                            if (!Number.isInteger(value) || value < 1) {
                                setFailed("That has to be a whole number, one or more.");
                                event.target.value = String(settings.low_inventory_threshold);
                                return;
                            }

                            if (value === settings.low_inventory_threshold) return;

                            save({ low_inventory_threshold: value }, "threshold");
                        }}
                        className="h-11 w-24 rounded-[14px] border border-brand-paper/15 bg-[#151412] px-3 text-brand-paper"
                    />

                    {saved === "threshold" && (
                        <span role="status" className="inline-flex items-center gap-1 text-sm text-brand-accent">
                            <FiCheck aria-hidden="true" className="size-4" />
                            Saved
                        </span>
                    )}
                </div>
            )}

            {failed && (
                <p role="alert" className="pb-1 text-sm text-[#FF8F7A]">
                    {failed}
                </p>
            )}
        </div>
    );
}
