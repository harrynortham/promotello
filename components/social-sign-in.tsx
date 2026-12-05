"use client";

import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { FaApple } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";

import { Button } from "@/components/ui/button";
import { createClient } from "@/utils/supabase/client";

// "Continue with Google / Apple" for sign-in and sign-up. Supabase sends
// people to the provider and back to /auth/callback, which signs them in
// and continues to `next`. A new email creates an account; an existing
// one signs in to it.

type Provider = "google" | "apple";

// Only providers set up in Supabase are shown. Set in Vercel and
// .env.local, e.g. NEXT_PUBLIC_AUTH_PROVIDERS=google,apple
export const authProviders = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter((value): value is Provider => value === "google" || value === "apple");

// Google is the outline button and Apple is the ink one -- which is
// what their own brand guidance asks for, and what the two variants
// already are. They were written out as classNames before there were
// variants to name (mockup 191).
const details: Record<
    Provider,
    { label: string; icon: React.ReactNode; variant: React.ComponentProps<typeof Button>["variant"] }
> = {
    google: {
        label: "Continue with Google",
        icon: <FcGoogle aria-hidden="true" className="size-5" />,
        variant: "outline",
    },
    apple: {
        label: "Continue with Apple",
        icon: <FaApple aria-hidden="true" className="size-5" />,
        variant: "ink",
    },
};

export function SocialSignIn({
    next,
    dividerLabel = "or use your email",
}: {
    // Where to go after signing in; a function is called on click (for
    // pages that read ?next= from the address bar then).
    next: string | (() => string);
    dividerLabel?: string;
}) {
    const [pending, setPending] = useState<Provider | null>(null);
    const [errorMessage, setErrorMessage] = useState("");

    if (authProviders.length === 0) return null;

    async function signIn(provider: Provider) {
        setPending(provider);
        setErrorMessage("");

        const destination = typeof next === "function" ? next() : next;

        const { error } = await createClient().auth.signInWithOAuth({
            provider,
            options: {
                redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`,
            },
        });

        // On success the browser is already on its way to the provider.
        if (error) {
            setPending(null);
            setErrorMessage("We couldn't connect to that service. Try again, or use your email.");
        }
    }

    return (
        <div className="mt-8 space-y-3">
            {authProviders.map((provider) => (
                <Button
                    key={provider}
                    type="button"
                    variant={details[provider].variant}
                    block
                    disabled={pending !== null}
                    onClick={() => signIn(provider)}
                >
                    {details[provider].icon}
                    {pending === provider ? "Connecting…" : details[provider].label}
                </Button>
            ))}

            {errorMessage && (
                <Alert kind="error">
                    <AlertTitle>That didn&rsquo;t work</AlertTitle>
                    <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
            )}

            <div
                className="flex items-center gap-3 pt-3 text-xs font-semibold uppercase tracking-[1px] text-brand-ink"
                aria-hidden="true"
            >
                <span className="h-px flex-1 bg-brand-ink/20" />
                {dividerLabel}
                <span className="h-px flex-1 bg-brand-ink/20" />
            </div>
        </div>
    );
}
