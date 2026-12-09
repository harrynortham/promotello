"use client";

import { whatWentWrong } from "@/lib/save-errors";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { createClient } from "@/utils/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";

type InviteAcceptanceProps = {
    token: string;
    businessId: string;
    label: string;
};

export default function InviteAcceptance({ token, businessId, label }: InviteAcceptanceProps) {
    const router = useRouter();
    const [isAccepting, setIsAccepting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    async function acceptInvitation() {
        setIsAccepting(true);
        setErrorMessage("");

        const { error } = await createClient().rpc("accept_business_invitation", {
            requested_token: token,
        });

        if (error) {
            setErrorMessage(whatWentWrong(error, "accepting an invitation"));
            setIsAccepting(false);
            return;
        }

        router.push(`/business/${businessId}?welcome=1`);
        router.refresh();
    }

    return (
        <>
            {errorMessage && (
                <Alert kind="error" className="mt-6"><AlertDescription>{errorMessage}</AlertDescription></Alert>
            )}

            <Button variant="ink" type="button" onClick={acceptInvitation} disabled={isAccepting} className="mt-8 w-full">
                {isAccepting ? "Accepting…" : label}
            </Button>
        </>
    );
}
