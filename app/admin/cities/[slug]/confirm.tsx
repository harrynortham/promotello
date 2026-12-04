"use client";

import { useEffect, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

// Nothing on the cities page moves anything without saying how much
// first (mockup 190). It is the same dialog every time, because the thing
// being promised is the same every time: these numbers, then this press,
// and nothing before it.
//
// `count` is loaded when the dialog opens rather than with the page: the
// answer is a handful of counts across businesses and leads, and asking
// for every row's worth up front would be most of a page nobody opened.
export function Confirm({
    open,
    title,
    describe,
    confirmLabel,
    counts,
    footnote,
    problem,
    working,
    onConfirm,
    onCancel,
    children,
}: {
    open: boolean;
    title: string;
    describe: string;
    confirmLabel: string;
    counts?: { value: number | string; label: string }[] | null;
    footnote?: React.ReactNode;
    problem?: string;
    working?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
    children?: React.ReactNode;
}) {
    return (
        <Dialog open={open} onOpenChange={(next) => (!next ? onCancel() : undefined)}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{describe}</DialogDescription>
                </DialogHeader>

                {counts === null ? (
                    <p className="text-sm text-brand-ink/65">Working out what would move…</p>
                ) : counts && counts.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-3">
                        {counts.map((count) => (
                            <div key={count.label} className="rounded-xl border border-brand-ink/10 p-3">
                                <span className="font-heading text-2xl font-extrabold leading-none">
                                    {count.value}
                                </span>
                                <span className="mt-1 block text-xs text-brand-ink/65">{count.label}</span>
                            </div>
                        ))}
                    </div>
                ) : null}

                {footnote && <p className="text-sm text-brand-ink/70">{footnote}</p>}

                {children}

                {problem && (
                    <Alert kind="error">
                        <AlertTitle>That didn&apos;t work</AlertTitle>
                        <AlertDescription>{problem}</AlertDescription>
                    </Alert>
                )}

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onCancel} disabled={working}>
                        Cancel
                    </Button>
                    <Button variant="ink" type="button" onClick={onConfirm} disabled={working || counts === null}>
                        {working ? "Working…" : confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// Loads a preview the moment a dialog opens, keyed on the question being
// asked, so an answer to the last question never appears beside a new one.
//
// A null key means there is nothing to ask about yet -- no city picked --
// and a key that has changed since the answer arrived reads as "still
// working it out", which is what it is.
export function usePreview<T>(key: string | null, load: () => Promise<T | null>) {
    const [loaded, setLoaded] = useState<{ key: string; data: T | null } | null>(null);

    useEffect(() => {
        if (!key) return;

        let alive = true;

        void load().then((data) => {
            if (alive) setLoaded({ key, data });
        });

        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    return loaded?.key === key ? (loaded?.data ?? null) : null;
}
