"use client";

import {
    useWatch,
    type Control,
    type FieldErrors,
    type UseFormRegister,
    type UseFormSetValue,
} from "react-hook-form";

import { invalidProps } from "@/components/field-error";
import { AlertFieldError } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { WEEK, type DayValues, type HoursValues } from "@/lib/business-hours";

// The seven days, open or closed, with times where they are open. Shared
// by the hours page and the setup flow, which ask for exactly the same
// thing and shouldn't drift apart.

function StatusButton({
    pressed,
    onClick,
    children,
    dark = false,
}: {
    pressed: boolean;
    onClick: () => void;
    children: React.ReactNode;
    dark?: boolean;
}) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            onClick={onClick}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition ${
                dark
                    ? pressed
                        ? "bg-[#F4F0E6] text-[#151412]"
                        : "text-[#A8A39A] hover:bg-white/10 hover:text-[#F4F0E6]"
                    : pressed
                        ? "bg-brand-ink text-white"
                        : "text-brand-ink/70 hover:bg-brand-ink/5 hover:text-brand-ink"
                }`}
        >
            {children}
        </button>
    );
}

function DayRow({
    index,
    name,
    control,
    register,
    setValue,
    errors,
    revalidate,
    dark = false,
}: {
    index: number;
    name: string;
    control: Control<HoursValues>;
    register: UseFormRegister<HoursValues>;
    setValue: UseFormSetValue<HoursValues>;
    errors?: { status?: { message?: string }; closesAt?: { message?: string } };
    // After a failed save, check each change straight away so errors clear.
    revalidate: boolean;
    dark?: boolean;
}) {
    const [status, opensAt, closesAt] = useWatch({
        control,
        name: [`days.${index}.status`, `days.${index}.opensAt`, `days.${index}.closesAt`],
    });

    function choose(next: DayValues["status"]) {
        const options = { shouldDirty: true, shouldValidate: revalidate };
        // Opening a day starts at 9am to 5pm, ready to adjust.
        if (next === "open") {
            if (!opensAt) setValue(`days.${index}.opensAt`, "09:00", options);
            if (!closesAt) setValue(`days.${index}.closesAt`, "17:00", options);
        }
        setValue(`days.${index}.status`, next, options);
    }
    const error = errors?.status?.message ?? errors?.closesAt?.message;

    return (
        // Open days are white, closed days grey, and unset days cream.
        // On ink the same three steps, darkest for a day that is shut.
        <li className={`rounded-xl border p-4 transition sm:p-5 ${
            error
                ? "border-destructive/50"
                : dark
                    ? "border-[#4A463F]"
                    : "border-brand-ink/10"
        } ${
            dark
                ? status === "open"
                    ? "bg-[#24221F]"
                    : status === "closed"
                        ? "bg-[#1A1917]"
                        : "bg-[#1F1E1B]"
                : status === "open"
                    ? "bg-white"
                    : status === "closed"
                        ? "bg-brand-ink/[0.06]"
                        : "bg-brand-paper"
        }`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className={`font-semibold ${dark ? "text-[#F4F0E6]" : ""} ${status === "closed" ? (dark ? "text-[#A8A39A]" : "text-brand-ink/65") : ""}`}>{name}</p>
                    {!status && <p className={`text-xs ${dark ? "text-[#A8A39A]" : "text-brand-ink/65"}`}>Not set yet</p>}
                    {status === "closed" && <p className={`text-xs ${dark ? "text-[#A8A39A]" : "text-brand-ink/65"}`}>Closed all day</p>}
                </div>

                <div role="group" aria-label={`${name} open or closed`} className={`inline-flex rounded-full border p-1 ${dark ? "border-[#4A463F] bg-[#151412]" : "border-brand-ink/15 bg-white"}`}>
                    <StatusButton dark={dark} pressed={status === "open"} onClick={() => choose("open")}>
                        Open
                    </StatusButton>
                    <StatusButton dark={dark} pressed={status === "closed"} onClick={() => choose("closed")}>
                        Closed
                    </StatusButton>
                </div>
            </div>

            {status === "open" && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Input
                        type="time"
                        aria-label={`${name} opens`}
                        className={`w-auto ${dark ? "border-[#4A463F] bg-[#151412] text-[#F4F0E6] [color-scheme:dark]" : ""}`}
                        {...register(`days.${index}.opensAt`)}
                    />
                    <span className={`text-sm ${dark ? "text-[#A8A39A]" : "text-brand-ink/65"}`}>to</span>
                    <Input
                        type="time"
                        aria-label={`${name} closes`}
                        className={`w-auto ${dark ? "border-[#4A463F] bg-[#151412] text-[#F4F0E6] [color-scheme:dark]" : ""}`}
                        {...register(`days.${index}.closesAt`)}
                        {...invalidProps(`day-${index}-error`, error ? { message: error } : undefined)}
                    />
                </div>
            )}

            <div className="mt-2">
                <AlertFieldError id={`day-${index}-error`}>{error}</AlertFieldError>
            </div>
        </li>
    );
}


export function HoursFields({
    control,
    register,
    setValue,
    errors,
    revalidate,
    tone = "light",
}: {
    control: Control<HoursValues>;
    register: UseFormRegister<HoursValues>;
    setValue: UseFormSetValue<HoursValues>;
    errors?: FieldErrors<HoursValues>["days"];
    revalidate: boolean;
    tone?: "light" | "dark";
}) {
    const dark = tone === "dark";
    return (
        <ul className="space-y-3">
            {WEEK.map((day, index) => (
                <DayRow
                    key={day.dayOfWeek}
                    index={index}
                    name={day.name}
                    control={control}
                    register={register}
                    setValue={setValue}
                    errors={errors?.[index]}
                    revalidate={revalidate}
                    dark={dark}
                />
            ))}
        </ul>
    );
}
