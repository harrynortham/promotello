import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { joinWaitlist } from "./actions";

export const metadata: Metadata = {
    title: "Join the waitlist",
    description: "Promotello is open to every town in Great Britain. If you are somewhere else, tell us where and we'll let you know when we arrive.",
};

type PageProps = { searchParams: Promise<{ joined?: string; error?: string }> };

async function WaitlistContent({ searchParams }: PageProps) {
    // Read the request first, so this is not prerendered at build time.
    const { joined, error } = await searchParams;

    if (joined) {
        return (
            <Alert kind="success">
<AlertTitle>You&apos;re on the list</AlertTitle>
                <AlertDescription>
                    We&apos;ll email you as soon as Promotello opens where you are. In the meantime, take a look at{" "}
                    <Link href="/demo" className="font-medium underline">the demo</Link>.
                </AlertDescription>
            </Alert>
        );
    }

    return (
        <>
            <p className="text-lg leading-8 text-brand-ink">
                Promotello is open to every town in Great Britain, so if that is where you are, you can
                <Link href="/business/signup" className="font-medium underline"> sign up now</Link>. This page
                is for everywhere else: tell us where you are and we&apos;ll email you when we arrive. The
                places with the most interest are first in line.
            </p>

            {error && (
                <Alert kind="error" className="mt-6">
                    <AlertTitle>That didn&apos;t work</AlertTitle>
                    <AlertDescription>Check your name, email and town, and try again.</AlertDescription>
                </Alert>
            )}

            <form action={joinWaitlist} className="mt-8 space-y-5 rounded-3xl border border-brand-ink/10 bg-white p-6 sm:p-8">
                <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="name">Your name</Label>
                        <Input id="name" name="name" required maxLength={120} autoComplete="name" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" name="email" type="email" required maxLength={320} autoComplete="email" />
                    </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="businessName">Business name (optional)</Label>
                        <Input id="businessName" name="businessName" maxLength={160} autoComplete="organization" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="town">Where are you?</Label>
                        <Input id="town" name="town" required minLength={2} maxLength={100} placeholder="Town and country" autoComplete="address-level2" />
                    </div>
                </div>
                <SubmitButton variant="primary" pendingLabel="Joining…">Join the waitlist</SubmitButton>
                <p className="text-xs text-brand-ink/70">
                    We&apos;ll only use your email to tell you when Promotello opens near you. See our{" "}
                    <Link href="/legal/privacy" className="underline">privacy policy</Link>.
                </p>
            </form>
        </>
    );
}

export default function WaitlistPage(props: PageProps) {
    return (
        <main className="bg-brand-paper px-6 py-16 text-brand-ink sm:py-24">
            <div className="mx-auto max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-accent-text">Outside Great Britain</p>
                <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Join the waitlist</h1>
                <div className="mt-6">
                    <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
                        <WaitlistContent {...props} />
                    </Suspense>
                </div>
            </div>
        </main>
    );
}
