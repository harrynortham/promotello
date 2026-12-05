"use client";

import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

// A form that saves without leaving the page.
//
// These actions used to end in a redirect to ?saved=…, which nothing
// ever rendered: the parameter was read into the page's props and never
// shown. So the navigation bought no confirmation at all, and cost the
// thing a long admin form can least afford — a redirect remounts the
// page, and anything typed into one of the other sections and not yet
// saved goes with it. Somebody filling in an address, a phone number
// and a note loses two of the three by saving one.
//
// Now the action returns what happened and the form says so in place.
// Nothing navigates, so the other sections keep what is in them.
export type SaveResult = { saved?: string; error?: string } | null;

export function SavingForm({
    action,
    className,
    children,
}: {
    action: (state: SaveResult, formData: FormData) => Promise<SaveResult>;
    className?: string;
    children: React.ReactNode;
}) {
    const [state, submit] = useActionState(action, null);

    return (
        <form action={submit} className={className}>
            {children}

            {state?.error && (
                <Alert kind="error">
                    <AlertDescription>{state.error}</AlertDescription>
                </Alert>
            )}

            {state?.saved && !state.error && (
                // Alert gives a success role="status" rather than
                // role="alert", which is the polite announcement this
                // wanted: a confirmation should not interrupt somebody
                // already typing in the next field.
                <Alert kind="success">
                    <AlertDescription>{state.saved}</AlertDescription>
                </Alert>
            )}
        </form>
    );
}
