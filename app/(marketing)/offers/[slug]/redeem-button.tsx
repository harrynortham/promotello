"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { VoucherQr } from "@/components/voucher-qr";
import { createClient } from "@/utils/supabase/client";
import { sendVoucherConfirmation } from "./actions";
import { FollowButton } from "@/components/follow-button";

type Redemption = {
    id: string;
    redemption_code: string;
    used_at: string | null;
};

// "Copy code" (204). A button rather than a link, because it does
// something to the page rather than going anywhere -- and it says so
// afterwards, since a copy that gives no sign is a copy somebody
// presses twice.
function CopyCode({ code }: { code: string }) {
    const [copied, setCopied] = useState(false);

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
                void navigator.clipboard
                    ?.writeText(code)
                    .then(() => {
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 2_000);
                    })
                    .catch(() => undefined);
            }}
        >
            {copied ? "Copied" : "Copy code"}
        </Button>
    );
}

type RedeemButtonProps = {
    offerId: string;
    isSignedIn: boolean;
    isFullyClaimed?: boolean;
    isExpired?: boolean;
    initialRedemption: Redemption | null;
    // For the one ask worth making here: somebody who has just claimed
    // something from this business is the likeliest person in the world
    // to want to hear when it posts another.
    businessId: string;
    businessName: string;
    isFollowing: boolean;
    // The place's own page, for the two states that send somebody
    // there instead: ended, and all gone (204).
    businessHref: string;
    // The day it ended, which the ended state names.
    expiresOn?: string | null;
    // Where to come back to after signing in or creating an account.
    returnPath: string;
};

function parseRedemption(value: unknown): Redemption | null {
    const row = Array.isArray(value) ? value[0] : value;

    if (!row || typeof row !== "object") {
        return null;
    }

    if (
        !("id" in row) ||
        typeof row.id !== "string" ||
        !("redemption_code" in row) ||
        typeof row.redemption_code !== "string"
    ) {
        return null;
    }

    return {
        id: row.id,
        redemption_code: row.redemption_code,
        used_at:
            "used_at" in row && typeof row.used_at === "string"
                ? row.used_at
                : null,
    };
}

export default function RedeemButton({
    offerId,
    isSignedIn,
    isFullyClaimed = false,
    isExpired = false,
    initialRedemption,
    businessId,
    businessName,
    isFollowing,
    businessHref,
    expiresOn,
    returnPath,
}: RedeemButtonProps) {
    const router = useRouter();
    const busyRef = useRef(false);

    const [isRedeeming, setIsRedeeming] = useState(false);
    const [claimedRedemption, setClaimedRedemption] =
        useState<Redemption | null>(null);
    const [message, setMessage] = useState("");
    const [emailWarning, setEmailWarning] = useState("");

    const redemption = claimedRedemption ?? initialRedemption;

    async function redeemOffer() {
        if (busyRef.current || redemption) return;

        busyRef.current = true;
        setIsRedeeming(true);
        setMessage("");
        setEmailWarning("");

        try {
            const supabase = createClient();

            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser();

            if (userError || !user) {
                throw new Error(
                    "Please sign in before claiming this offer.",
                );
            }

            // Recheck in case this offer was claimed in another tab.
            const existing = await supabase
                .from("offer_redemptions")
                .select("id, redemption_code, used_at")
                .eq("offer_id", offerId)
                .eq("user_id", user.id)
                .maybeSingle();

            if (existing.error) {
                throw new Error(
                    "We couldn’t check your vouchers. Please try again.",
                );
            }

            if (existing.data) {
                setClaimedRedemption(existing.data);
                router.refresh();
                return;
            }

            const { data, error } = await supabase.rpc(
                "redeem_offer",
                {
                    requested_offer_id: offerId,
                },
            );

            if (error) {
                // Another request may have created the claim first.
                const recovered = await supabase
                    .from("offer_redemptions")
                    .select("id, redemption_code, used_at")
                    .eq("offer_id", offerId)
                    .eq("user_id", user.id)
                    .maybeSingle();

                if (!recovered.error && recovered.data) {
                    setClaimedRedemption(recovered.data);
                    router.refresh();
                    return;
                }

                throw new Error(error.message);
            }

            const newRedemption = parseRedemption(data);

            if (!newRedemption) {
                throw new Error(
                    "We couldn’t display the result. Check My vouchers before trying again.",
                );
            }

            // Show the voucher even if the email service is unavailable.
            setClaimedRedemption(newRedemption);

            try {
                const { ok } = await sendVoucherConfirmation(newRedemption.id);

                if (!ok) throw new Error("Email not sent");
            } catch {
                setEmailWarning(
                    "Your voucher is saved, but we couldn’t send the confirmation email. You can still access it in My vouchers.",
                );
            }

            router.refresh();
        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : "We couldn’t claim this offer. Please try again.",
            );
        } finally {
            busyRef.current = false;
            setIsRedeeming(false);
        }
    }

    // Grabbed: the ticket's stub, under the tear line (204).
    if (redemption) {
        const isUsed = Boolean(redemption.used_at);

        return (
            <>
                <span className="self-center text-xs font-semibold uppercase tracking-[1.2px] text-brand-muted">
                    {isUsed ? "Used" : isExpired ? "This offer has ended" : "Show it when you pay"}
                </span>

                {!isUsed && !isExpired && (
                    <div className="self-center">
                        <VoucherQr
                            code={redemption.redemption_code}
                            className="size-[216px] rounded-[18px] bg-white p-4"
                        />
                    </div>
                )}

                <div className="self-center">
                    <span className="font-mono text-[30px] font-bold tracking-[4px] text-brand-ink">
                        {redemption.redemption_code}
                    </span>
                </div>

                <p className="m-0 text-center text-[14.5px] leading-[1.45] text-brand-muted">
                    {isUsed
                        ? "This one has been used."
                        : isExpired
                            ? "It ran out before it was used."
                            : "Staff scan it, or type the code."}
                </p>

                <div className="mt-1 flex flex-wrap justify-center gap-2.5">
                    <CopyCode code={redemption.redemption_code} />

                    <Button
                        render={<Link href={`/dashboard/offers/${redemption.id}`} />}
                        nativeButton={false}
                        variant="ink"
                        size="sm"
                    >
                        See it in your offers
                    </Button>
                </div>

                {/* Asked once, here, and never again: somebody who
                    already follows is not asked, and one that has been
                    used or has ended is a receipt rather than a moment. */}
                {!isUsed && !isExpired && !isFollowing && (
                    <div className="mt-1 border-t border-[#CFC8B8] pt-4 text-center">
                        <p className="m-0 text-[14.5px] leading-[1.45] text-brand-muted">
                            Want to know when {businessName} posts another?
                        </p>

                        <div className="mt-3 flex justify-center">
                            <FollowButton
                                businessId={businessId}
                                initialFollowing={isFollowing}
                                isSignedIn
                                size="sm"
                            />
                        </div>
                    </div>
                )}

                {emailWarning && (
                    <Alert kind="warning" className="mt-1 text-left">
                        <AlertTitle>It&apos;s yours, but the email didn&apos;t send</AlertTitle>
                        <AlertDescription>{emailWarning}</AlertDescription>
                    </Alert>
                )}
            </>
        );
    }

    // Ended (204).
    if (isExpired) {
        return (
            <>
                <p className="m-0 text-center font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                    {expiresOn ? `This offer ended on ${expiresOn}.` : "This offer has ended."}
                </p>

                <Button
                    render={<Link href={businessHref} />}
                    nativeButton={false}
                    variant="outline"
                    size="lg"
                    className="whitespace-nowrap"
                >
                    See what else is on at {businessName}
                </Button>
            </>
        );
    }

    // All gone (204).
    if (isFullyClaimed) {
        return (
            <>
                <p className="m-0 text-center font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                    Every one of these has been grabbed.
                </p>

                <Button
                    render={<Link href={businessHref} />}
                    nativeButton={false}
                    variant="outline"
                    size="lg"
                    className="whitespace-nowrap"
                >
                    See what else is on at {businessName}
                </Button>
            </>
        );
    }

    // Signed out: the same button, and a line saying what happens next
    // (204). The sign-in carries ?claim=1, so the offer is grabbed the
    // moment they are back.
    if (!isSignedIn) {
        return (
            <>
                <Button
                    variant="ink"
                    render={<Link href={`/login?next=${encodeURIComponent(`${returnPath}?claim=1`)}`} />}
                    nativeButton={false}
                    size="lg"
                >
                    Grab it
                </Button>

                <p className="m-0 text-center text-[14.5px] leading-[1.45] text-brand-muted">
                    We&apos;ll ask for your email first. No password to remember.
                </p>
            </>
        );
    }

    // Signed in, and it can be grabbed (203, 205).
    return (
        <>
            <Button
                variant="ink"
                type="button"
                onClick={redeemOffer}
                busy={isRedeeming}
                disabled={isRedeeming}
                size="lg"
            >
                {isRedeeming ? "Grabbing…" : "Grab it"}
            </Button>

            <p className="m-0 text-center text-[14.5px] leading-[1.45] text-brand-muted">
                Free to grab. Show it when you pay.
            </p>

            {message && (
                <Alert kind="error" className="mt-1 text-left">
                    <AlertTitle>That didn&apos;t go through</AlertTitle>
                    <AlertDescription>{message}</AlertDescription>
                </Alert>
            )}
        </>
    );
}
