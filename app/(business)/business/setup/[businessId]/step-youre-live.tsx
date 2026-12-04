"use client";

import { useState, useTransition } from "react";
import Link from "next/link";

import { markBioLinkCopied } from "../../(business-dashboard)/[businessId]/checklist-actions";
import { Button } from "@/components/ui/button";

// The last screen (mockups 177 and 185). Not a step: the five are
// behind them and this is what to do now.
//
// Two jobs, because they are the two that happen away from this
// screen -- a link pasted into Instagram and a poster in a window --
// which is why neither was ever in the walkthrough.

export function YoureLive({
    businessId,
    businessSlug,
    handle,
    firstName,
}: {
    businessId: string;
    businessSlug: string | null;
    handle: string;
    firstName: string | null;
}) {
    const link = `promotello.com/@${handle}`;
    const [copied, setCopied] = useState(false);
    const [, startSaving] = useTransition();

    function copy() {
        navigator.clipboard?.writeText(`https://${link}`).catch(() => undefined);
        setCopied(true);

        // Pressing it is the only moment we know about: nothing can
        // see inside somebody's Instagram bio. Today's behaviour,
        // kept.
        startSaving(() => {
            markBioLinkCopied(businessId).catch(() => undefined);
        });
    }

    return (
        <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold uppercase tracking-[1.5px] text-[#C8F53C]">
                    Your page is live
                </span>

                <h1 className="m-0 font-heading text-[34px] font-extrabold leading-[0.98] tracking-[-1.2px] lg:text-[48px]">
                    You&apos;re on the street{firstName ? `, ${firstName}` : ""}.
                </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-[#24221F] px-4 py-2.5 font-mono text-[14px] font-semibold text-[#D9D4C8]">
                    {link}
                </span>

                <Button variant="onInk" size="sm" type="button"
                    onClick={copy}>
                    {copied ? "Copied" : "Copy link"}
                </Button>

                {/* A page with no slug yet has nothing to open,
                    which is rarer than it looks: the trigger makes one
                    from the name. */}
                <Button variant="onInk" size="sm" render={<Link href={businessSlug ? `/businesses/${businessSlug}` : `/business/${businessId}`} />} nativeButton={false}>
                    See my page
                </Button>
            </div>

            <div className="flex flex-col gap-3">
                <span className="font-heading text-[20px] font-extrabold">
                    Two things that get people to it
                </span>

                <Job
                    title="Put your link in your Instagram bio"
                    blurb="Copy it, paste it, done."
                    action={
                        <Button variant="primary" type="button"
                            onClick={copy}>
                            {copied ? "Copied" : "Copy my link"}
                        </Button>
                    }
                />

                <Job
                    title="Print a poster for your window"
                    blurb="One poster is all you need to start."
                    action={
                        <Button variant="primary" render={<Link href={`/business/${businessId}/posters`} />} nativeButton={false}>
                            Make my poster
                        </Button>
                    }
                />
            </div>

            <div className="flex flex-col items-start gap-2">
                <Button variant="onInk" render={<Link href={`/business/${businessId}`} />} nativeButton={false}>
                    Go to my dashboard
                </Button>

                <span className="text-[14px] text-[#A8A39A]">
                    Both jobs are waiting for you there too.
                </span>
            </div>
        </div>
    );
}

function Job({
    title,
    blurb,
    action,
}: {
    title: string;
    blurb: string;
    action: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border-2 border-[#4A463F] p-4">
            <span className="min-w-0">
                <span className="block text-[16px] font-semibold">{title}</span>
                <span className="block text-[14px] text-[#A8A39A]">{blurb}</span>
            </span>

            {action}
        </div>
    );
}
