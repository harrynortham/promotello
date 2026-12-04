"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { reopenBusiness } from "./actions";

// Reopening has never had a control. The action has existed since
// 20261207150000 and the page hid the whole section once closed_at
// was set, so the only way back was a URL nobody is given.
//
// No confirmation: putting a business back is what the owner came
// here for, and it undoes itself by closing again.

function Press() {
    const { pending } = useFormStatus();

    return (
        <Button variant="primary" type="submit" disabled={pending}>
            {pending ? "Opening…" : "Open it again"}
        </Button>
    );
}

export function ReopenBusiness({ businessId }: { businessId: string }) {
    return (
        <form action={reopenBusiness}>
            <input type="hidden" name="businessId" value={businessId} />
            <Press />
        </form>
    );
}
