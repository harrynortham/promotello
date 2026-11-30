"use client";

import Link from "next/link";
import { useState } from "react";
import { FiCheck, FiCopy, FiExternalLink } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { roles } from "@/lib/team-roles";

// The staff guide, and who can do what. Both in the side column
// (docs/restyle/mockups/72).
//
// The roles list is generated from lib/team-roles.ts, which is the
// same source the invite form reads. Two hand-written lists of what
// a role can do is one list that is wrong.

export function StaffGuideCard({ businessId }: { businessId: string }) {
    const [copied, setCopied] = useState(false);
    const path = `/staff-guide/${businessId}`;

    async function copy() {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}${path}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            // A browser that refuses the clipboard is not an error
            // worth a dialog: the link is on screen and the button
            // beside it opens the page.
            setCopied(false);
        }
    }

    return (
        <section className="rounded-[24px] bg-[#24221F] p-6">
            <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">
                The staff guide
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#D9D4C8]">
                One page showing how to scan a customer and add a stamp. Send it to
                anybody you have just invited.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
                {/* A link, not a Button rendering one: Button
                    stamps role="button" on the anchor, which tells a
                    screen reader this presses something when it goes
                    somewhere. */}
                <Link
                    href={path}
                    target="_blank"
                    className="inline-flex items-center gap-2 rounded-full border border-brand-paper/25 text-brand-paper hover:bg-brand-paper/10 min-h-9 px-3 text-sm font-medium"
                >
                    Open it
                    <FiExternalLink aria-hidden="true" />
                </Link>

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copy}
                    className="border-brand-paper/25 bg-transparent text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                >
                    {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
                    {copied ? "Copied" : "Copy the link"}
                </Button>
            </div>
        </section>
    );
}

export function WhoCanDoWhat() {
    return (
        <section className="rounded-[24px] bg-[#24221F] p-6">
            <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">
                Who can do what
            </h2>

            <dl className="mt-4 flex flex-col gap-4">
                {roles.map((role) => (
                    <div key={role.key}>
                        <dt className="text-[15px] font-semibold">{role.name}</dt>
                        <dd className="mt-1 text-sm leading-6 text-[#A8A39A]">{role.can}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
