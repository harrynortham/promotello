"use client";

import Link from "next/link";
import { useState } from "react";
import { FiArrowRight } from "react-icons/fi";

import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { joinStampCardAsGuest } from "@/app/(marketing)/businesses/[slug]/actions";

const action =
    "h-11 w-full bg-brand-accent px-6 text-base font-medium text-brand-on-accent transition hover:bg-brand-accent/90 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// The panel this sits on. On a business page it is the dark card; on
// the card's own page it is the cream one, and white-on-cream is not
// small print, it is no print.
const tones = {
    dark: {
        box: "bg-white/10",
        label: "text-white/70",
        small: "text-white/60",
        link: "text-white",
    },
    light: {
        box: "bg-white",
        label: "text-brand-ink/70",
        small: "text-brand-ink/65",
        link: "text-brand-ink",
    },
};

// Joining needs a name and an email, but a business's page is the wrong
// place to open with a form: someone reading about a barber hasn't decided
// they want a card yet, and two white input boxes shout louder on this panel
// than the thing being offered.
//
// So the card makes its offer, and the fields only appear once the person
// has said yes. The button keeps its label across both steps, because the
// thing they asked for hasn't changed — the second press is the one that
// does it.
export function StampCardJoin({
    programId,
    businessId,
    loginHref,
    // The server sent them back with something to correct, so the fields
    // need to be open and showing it rather than hidden behind the button.
    startOpen = false,
    tone = "dark",
    // Which page to come back to if it goes wrong. Not a path: the
    // action builds both, so nothing a browser sends decides where
    // somebody lands.
    from,
}: {
    programId: string;
    businessId: string;
    loginHref: string;
    startOpen?: boolean;
    tone?: keyof typeof tones;
    from?: "join";
}) {
    const [open, setOpen] = useState(startOpen);
    const colours = tones[tone];

    if (!open) {
        return (
            <div className="w-full shrink-0 sm:w-auto">
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className={`${action} inline-flex items-center justify-center gap-2 rounded-md sm:w-auto`}
                >
                    Get my card
                    <FiArrowRight aria-hidden="true" />
                </button>

                <p className={`mt-3 text-center text-xs sm:text-right ${colours.small}`}>
                    Free, and no app to download.
                </p>
            </div>
        );
    }

    return (
        <form action={joinStampCardAsGuest} className={`w-full shrink-0 rounded-2xl p-4 sm:w-80 ${colours.box}`}>
            <input type="hidden" name="programId" value={programId} />
            <input type="hidden" name="businessId" value={businessId} />
            {from && <input type="hidden" name="from" value={from} />}

            <div className="space-y-2">
                <Label htmlFor="stamp card-name" className={`text-xs ${colours.label}`}>
                    Your name
                </Label>
                <Input
                    id="stamp card-name"
                    name="name"
                    required
                    maxLength={80}
                    autoComplete="given-name"
                    autoFocus={!startOpen}
                    placeholder="Ellie"
                    className="bg-white text-brand-ink"
                />

                <Label htmlFor="stamp card-email" className={`text-xs ${colours.label}`}>
                    Email
                </Label>
                <Input
                    id="stamp card-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="bg-white text-brand-ink"
                />
            </div>

            <SubmitButton pendingLabel="Joining…" className={`${action} mt-3 rounded-md`}>
                Get my card
            </SubmitButton>

            <p className={`mt-3 text-xs ${colours.small}`}>
                No app and no password. Already have an account?{" "}
                <Link href={loginHref} className={`font-medium underline ${colours.link}`}>
                    Log in
                </Link>
                .
            </p>
        </form>
    );
}
