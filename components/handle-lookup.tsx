"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normaliseHandle } from "@/lib/reserved-handles";

// "Looking for a place? Type its handle." on the 404
// (docs/restyle/mockups/61-404-page.html).
//
// It goes to /@<handle> and lets that page decide: a live one renders,
// an old one redirects to the current address, and anything else comes
// back here. Nothing is looked up before navigating, so this cannot
// tell anybody whether a handle exists -- which is the same answer the
// address bar already gives.
export function HandleLookup() {
    const router = useRouter();
    const [handle, setHandle] = useState("");

    const cleaned = normaliseHandle(handle);

    return (
        <form
            className="mt-12 max-w-md"
            onSubmit={(event) => {
                event.preventDefault();
                if (cleaned) router.push(`/@${cleaned}`);
            }}
        >
            <Label htmlFor="handle-lookup" className="text-brand-paper">
                Looking for a place? Type its handle.
            </Label>

            <div className="mt-3 flex items-center gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-1 rounded-[14px] border-2 border-brand-paper bg-white pl-4">
                    <span className="shrink-0 text-sm text-brand-ink/55">promotello.com/@</span>

                    <Input
                        id="handle-lookup"
                        value={handle}
                        onChange={(event) => setHandle(event.target.value)}
                        maxLength={30}
                        className="border-0 bg-transparent px-0"
                    />
                </div>

                <Button type="submit" disabled={!cleaned} className="min-h-[54px] shrink-0 rounded-full px-6 font-heading font-extrabold">
                    Go
                </Button>
            </div>
        </form>
    );
}
