"use client";

import { GiftImageField } from "./gift-image-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { automationDetails, type AutomationKind } from "@/lib/automations";

type Saved = {
    reward: string | null;
    valid_days: number;
    inactive_days: number;
    terms: string | null;
    image_url: string | null;
} | undefined;

// The reward a message carries, and the rules around it. Lifted out
// of the card it used to live in, unchanged: same fields, same
// limits, same names, so saveAutomation reads exactly what it did.
export function RewardFields({
    businessId,
    kind,
    saved,
}: {
    businessId: string;
    kind: AutomationKind;
    saved: Saved;
}) {
    const details = automationDetails[kind];
    const automation = saved;
    const canUse = true;

    return (
        <div className="flex flex-col gap-4 text-brand-paper [&_input]:bg-brand-ink [&_textarea]:bg-brand-ink">
                <div className="space-y-2">
                    <Label htmlFor={`${kind}-reward`}>Reward</Label>
                    <Input
                        id={`${kind}-reward`}
                        name="reward"
                        required
                        minLength={3}
                        maxLength={120}
                        defaultValue={automation?.reward ?? details.defaultReward ?? ""}
                        disabled={!canUse}
                    />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor={`${kind}-valid`}>Valid for (days)</Label>
                        <Input
                            id={`${kind}-valid`}
                            name="validDays"
                            type="number"
                            min={7}
                            max={90}
                            defaultValue={automation?.valid_days ?? 30}
                            disabled={!canUse}
                        />
                    </div>

                    {kind === "winback" && (
                        <div className="space-y-2">
                            <Label htmlFor="winback-inactive">After no visit for (days)</Label>
                            <Input
                                id="winback-inactive"
                                name="inactiveDays"
                                type="number"
                                min={30}
                                max={365}
                                defaultValue={automation?.inactive_days ?? 60}
                                disabled={!canUse}
                            />
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    <Label htmlFor={`${kind}-terms`}>Terms (optional)</Label>
                    <Textarea
                        id={`${kind}-terms`}
                        name="terms"
                        rows={2}
                        maxLength={500}
                        placeholder="e.g. One per customer. Not with any other offer."
                        defaultValue={automation?.terms ?? ""}
                        disabled={!canUse}
                    />
                    <p className="text-xs text-brand-ink/60">
                        Shown in the email and on the screen your staff see when they scan it.
                    </p>
                </div>

                <GiftImageField
                    businessId={businessId}
                    kind={kind}
                    savedImageUrl={automation?.image_url ?? null}
                    disabled={!canUse}
                />
        </div>
    );
}
