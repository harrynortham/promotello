"use client";

import { Alert, AlertAction, AlertDescription, AlertFieldError, AlertTitle } from "@/components/ui/alert";

// A page that renders all five, for comparing against mockup 131.
// Not linked from anywhere and not indexed.
const ALL = [
    { kind: "info" as const, title: "Your page isn't live yet", body: "Open it to see what a customer would see, and work down the list below.", action: "See your page" },
    { kind: "success" as const, title: "Offer saved and live.", body: "Your followers are being told now.", dismiss: true },
    { kind: "warning" as const, title: "This business is closed", body: "Its offers aren't showing and nobody new can join its stamp card. Nothing has been deleted.", action: "Reopen The Old Sock Van" },
    { kind: "error" as const, title: "We couldn't save that.", body: "Describe the reward in 3 to 120 characters, then try again." },
    { kind: "plan" as const, title: "An offer is paused", body: "Free keeps your newest offer live and pauses the rest. They go back up the moment you are on a paid plan again. Nothing is deleted.", action: "See Pro" },
];

export default function KindsPage() {
    return (
        <main className="mx-auto flex max-w-[760px] flex-col gap-4 bg-brand-ink p-6 text-brand-paper">
            {ALL.map((one) => (
                <Alert key={one.kind} kind={one.kind} onDismiss={one.dismiss ? () => {} : undefined}>
                    <AlertTitle>{one.title}</AlertTitle>
                    <AlertDescription>{one.body}</AlertDescription>

                    {one.action && (
                        <AlertAction>
                            <span>{one.action}</span>
                        </AlertAction>
                    )}
                </Alert>
            ))}

            {/* The one-line form: finished in its title. */}
            <Alert kind="success" compact onDismiss={() => {}}>
                <AlertTitle>Stamp added. 6 of 8.</AlertTitle>
            </Alert>

            <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
                What do they earn?
                <input
                    aria-invalid
                    aria-describedby="reward-problem"
                    defaultValue="A"
                    className="min-h-[52px] rounded-[14px] border-[3px] border-[#FF6B4A] bg-brand-paper px-4 text-brand-ink"
                />
                <AlertFieldError id="reward-problem">Give it at least 3 characters.</AlertFieldError>
            </label>
        </main>
    );
}
