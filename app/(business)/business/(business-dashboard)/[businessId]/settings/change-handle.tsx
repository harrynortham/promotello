"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createClient } from "@/utils/supabase/client";

// set_business_handle() does the work: it is owner-and-admin only, it
// refuses the reserved list, and it keeps the old handle pointing
// here (20270326090000, and app/bio/[handle] reads business_handles
// for the redirect). Nothing about any of that is reimplemented.

export function ChangeHandle({
    businessId,
    handle,
    siteHost,
}: {
    businessId: string;
    handle: string | null;
    siteHost: string;
}) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState(handle ?? "");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function save(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError(null);

        const { error: failed } = await createClient().rpc("set_business_handle", {
            requested_business_id: businessId,
            requested_handle: value.trim().toLowerCase(),
        });

        setBusy(false);

        if (failed) {
            // "Taken" and "reserved" say exactly what is wrong and are
            // worth passing through; anything else is ours to word.
            setError(
                /taken|reserved|already/i.test(failed.message)
                    ? failed.message
                    : "That link could not be changed. Try another.",
            );
            return;
        }

        setOpen(false);
        router.refresh();
    }

    if (!open) {
        return (
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <p className="font-heading text-lg font-extrabold tracking-[-0.3px] text-brand-paper">
                        {handle ? `${siteHost}/@${handle}` : "No link yet"}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[#A8A39A]">
                        Change it and the old address keeps working, so posters and bios
                        already out there still arrive here.
                    </p>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    className="shrink-0 border-brand-paper/25 bg-transparent text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                    onClick={() => setOpen(true)}
                >
                    Change handle
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={save} className="flex flex-col gap-3">
            <Label htmlFor="handle" className="text-sm text-[#D9D4C8]">
                Your handle
            </Label>

            <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-[#A8A39A]">{siteHost}/@</span>

                <input
                    id="handle"
                    name="handle"
                    autoComplete="off"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "handle-error" : undefined}
                    className="h-11 min-w-0 flex-1 rounded-[14px] border border-brand-paper/15 bg-[#151412] px-3 text-brand-paper"
                />
            </div>

            {error && (
                <p id="handle-error" role="alert" className="text-sm text-[#FF8F7A]">
                    {error}
                </p>
            )}

            <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy || !value.trim()}>
                    {busy ? "Saving…" : "Save changes"}
                </Button>

                <Button
                    type="button"
                    variant="ghost"
                    className="text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                    onClick={() => {
                        setOpen(false);
                        setValue(handle ?? "");
                        setError(null);
                    }}
                >
                    Cancel
                </Button>
            </div>
        </form>
    );
}
