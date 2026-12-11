"use client";

import { whatWentWrong } from "@/lib/save-errors";
import { FIELD } from "@/components/dark-field";
import { FormEvent, useState } from "react";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { UserAvatar } from "@/components/site/user-avatar";
import { initialsFor } from "@/lib/user-profile";
import { createClient } from "@/utils/supabase/client";
import { handOverBusiness, inviteTeamMember, type InviteResult } from "./actions";
import { invitableRoles, roleName } from "@/lib/team-roles";
import { StaffGuideCard, WhoCanDoWhat } from "./side-cards";
import { TeamHowItWorks } from "./how-it-works";

type Member = {
    user_id: string;
    email: string | null;
    role: "owner" | "admin" | "member";
    created_at: string;
};

type Invitation = {
    id: string;
    email: string;
    role: "owner" | "admin" | "member";
    expires_at: string;
    accepted_at: string | null;
    created_at: string;
};

type TeamManagementProps = {
    businessId: string;
    businessName: string;
    // Shown to Promotello staff who set a business up for its owner.
    suggestHandOver?: boolean;
    initialMembers: Member[];
    initialInvitations: Invitation[];
};

type ConfirmationAction =
    | {
        type: "member";
        id: string;
    }
    | {
        type: "invitation";
        id: string;
    }
    | null;

// The page is dark now (docs/restyle/mockups/72), and these were
// light-theme pills: purple-800 on purple-100 reads as near-black on
// near-black once the card behind it is #24221F.
function roleBadgeClass(role: Member["role"]) {
    if (role === "owner") {
        return "border-transparent bg-brand-accent text-brand-on-accent";
    }

    if (role === "admin") {
        return "border-brand-paper/25 bg-brand-paper/10 text-brand-paper";
    }

    return "border-brand-paper/15 bg-transparent text-[#D9D4C8]";
}

export default function TeamManagement({
    businessId,
    businessName,
    suggestHandOver = false,
    initialMembers,
    initialInvitations,
}: TeamManagementProps) {
    const [members, setMembers] = useState(initialMembers);
    const [invitations, setInvitations] = useState(initialInvitations);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [activeId, setActiveId] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [confirmationAction, setConfirmationAction] =
        useState<ConfirmationAction>(null);
    const [shareLink, setShareLink] = useState<{ url: string; emailSent: boolean; handOver: boolean } | null>(null);
    const [isHandingOver, setIsHandingOver] = useState(false);
    const [copied, setCopied] = useState(false);

    function applyInviteResult(result: InviteResult, handOver: boolean, form: HTMLFormElement) {
        if (!result.ok) {
            setErrorMessage(result.error);
            return;
        }

        setInvitations((current) => [
            result.invitation,
            ...current.filter((invitation) => !(handOver && invitation.role === "owner")),
        ]);
        setShareLink({ url: result.inviteUrl, emailSent: result.emailSent, handOver });
        setCopied(false);
        form.reset();
    }

    async function handleHandOver(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const form = event.currentTarget;
        setIsHandingOver(true);
        setErrorMessage("");
        setSuccessMessage("");
        setShareLink(null);

        const result = await handOverBusiness(businessId, String(new FormData(form).get("ownerEmail") ?? ""));
        applyInviteResult(result, true, form);
        setIsHandingOver(false);
    }

    async function copyShareLink() {
        if (!shareLink) return;

        try {
            await navigator.clipboard.writeText(shareLink.url);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    }

    async function handleInvite(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const form = event.currentTarget;
        const formData = new FormData(form);

        setIsSubmitting(true);
        setErrorMessage("");
        setSuccessMessage("");
        setShareLink(null);

        const result = await inviteTeamMember(
            businessId,
            String(formData.get("email") ?? ""),
            formData.get("role") === "admin" ? "admin" : "member",
        );

        applyInviteResult(result, false, form);
        setIsSubmitting(false);
    }

    async function changeRole(
        userId: string,
        newRole: "admin" | "member",
    ) {
        setActiveId(userId);
        setErrorMessage("");
        setSuccessMessage("");

        const supabase = createClient();

        const { data, error } = await supabase.rpc(
            "update_business_member_role",
            {
                requested_business_id: businessId,
                requested_user_id: userId,
                new_role: newRole,
            },
        );

        if (error) {
            setErrorMessage(whatWentWrong(error, "a team change"));
            setActiveId("");
            return;
        }

        setMembers((current) =>
            current.map((member) =>
                member.user_id === userId
                    ? { ...member, role: data.role }
                    : member,
            ),
        );

        setSuccessMessage("Team member role updated.");
        setActiveId("");
    }

    async function removeMember(userId: string) {
        setActiveId(userId);
        setErrorMessage("");
        setSuccessMessage("");

        const supabase = createClient();

        const { error } = await supabase.rpc("remove_business_member", {
            requested_business_id: businessId,
            requested_user_id: userId,
        });

        if (error) {
            setErrorMessage(whatWentWrong(error, "a team change"));
            setActiveId("");
            return;
        }

        setMembers((current) =>
            current.filter((member) => member.user_id !== userId),
        );

        setSuccessMessage("Team member removed.");
        setActiveId("");
        setConfirmationAction(null);
    }

    // A fresh token and another seven days. The rules -- owner only,
    // not already accepted, inside the same ten-an-hour limit as
    // creating one -- are in resend_business_invitation
    // (20270413090000), so a refusal here is the database's answer
    // rather than this page's opinion.
    async function sendAgain(invitationId: string) {
        setActiveId(invitationId);
        setErrorMessage("");
        setSuccessMessage("");

        const { data, error } = await createClient().rpc("resend_business_invitation", {
            requested_invitation_id: invitationId,
        });

        if (error) {
            setErrorMessage(whatWentWrong(error, "a team change"));
            setActiveId("");
            return;
        }

        setInvitations((current) =>
            current.map((invitation) =>
                invitation.id === invitationId
                    ? { ...invitation, expires_at: data.expires_at, created_at: data.created_at }
                    : invitation,
            ),
        );

        setShareLink({
            url: `${window.location.origin}/invite/${data.invitation_token}`,
            // The email is sent by the server action, not by this;
            // sending again issues the link and says so plainly
            // rather than claiming an email nobody watched leave.
            emailSent: false,
            handOver: false,
        });

        setSuccessMessage("Sent again. The old link has stopped working.");
        setActiveId("");
    }

    async function revokeInvitation(invitationId: string) {
        setActiveId(invitationId);
        setErrorMessage("");
        setSuccessMessage("");

        const supabase = createClient();

        const { error } = await supabase.rpc(
            "revoke_business_invitation",
            {
                requested_business_id: businessId,
                requested_invitation_id: invitationId,
            },
        );

        if (error) {
            setErrorMessage(whatWentWrong(error, "a team change"));
            setActiveId("");
            return;
        }

        setInvitations((current) =>
            current.filter((invitation) => invitation.id !== invitationId),
        );

        setSuccessMessage("Invitation revoked.");
        setActiveId("");
        setConfirmationAction(null);
    }

    async function confirmAction() {
        if (!confirmationAction) {
            return;
        }

        if (confirmationAction.type === "member") {
            await removeMember(confirmationAction.id);
            return;
        }

        await revokeInvitation(confirmationAction.id);
    }

    const pendingInvitations = invitations.filter(
        (invitation) => !invitation.accepted_at,
    );

    return (
        <div className="text-brand-paper">
            <div>
                <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent">
                            Team management
                        </p>

                        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                            {businessName} team
                        </h1>

                        <p className="mt-3 max-w-2xl text-[#D9D4C8]">
                            Anyone serving customers can scan an offer without borrowing
                            your login. Invite them here, choose what each person can
                            reach, and take it back the day they leave.
                        </p>
                    </div>

                    <div className="shrink-0">
                        <TeamHowItWorks />
                    </div>
                </header>

                <div className="mt-8 flex flex-wrap items-start gap-6">
                  <div className="flex min-w-0 flex-[3_1_460px] flex-col">

                <div className="space-y-4 empty:hidden [&:not(:has(*))]:hidden">
                    {errorMessage && (
                        <Alert kind="error">
                            <AlertTitle>Something went wrong</AlertTitle>
                            <AlertDescription>{errorMessage}</AlertDescription>
                        </Alert>
                    )}

                    {shareLink && (
                        <Alert kind="success">
                            <AlertTitle>
                                {shareLink.handOver ? "Hand-over ready" : "Invitation created"}
                            </AlertTitle>
                            <AlertDescription>
                                <p>
                                    {shareLink.emailSent
                                        ? "We've emailed the link. You can also share it directly:"
                                        : "We couldn't send the email, so share this link with them directly:"}
                                </p>
                                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                                    <code className="min-w-0 flex-1 truncate rounded-lg bg-[#24221F] px-3 py-2 text-xs text-brand-ink">
                                        {shareLink.url}
                                    </code>
                                    <Button type="button" variant="onInk" size="sm" onClick={copyShareLink}>
                                        {copied ? "Copied" : "Copy link"}
                                    </Button>
                                </div>
                            </AlertDescription>
                        </Alert>
                    )}

                    {successMessage && (
                        <Alert kind="success">
                            <AlertTitle>Success</AlertTitle>
                            <AlertDescription>{successMessage}</AlertDescription>
                        </Alert>
                    )}
                </div>

                <Card className="border-brand-paper/10 bg-[#24221F] text-brand-paper">
                    <CardHeader>
                        <CardTitle>Invite a team member</CardTitle>
                    </CardHeader>

                    <CardContent>
                        <form onSubmit={handleInvite} className="space-y-6">
                            <div className="space-y-2">
                                <Label htmlFor="email">Email address</Label>

                                <Input
                                    className={FIELD}
                                    id="email"
                                    name="email"
                                    type="email"
                                    required
                                    placeholder="staff@example.com"
                                />
                            </div>

                            <fieldset className="space-y-2">
                                <legend className="text-sm font-medium">What they can do</legend>

                                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                                    {invitableRoles.map((role) => (
                                        <label
                                            key={role.key}
                                            className="flex cursor-pointer items-start gap-3 rounded-[18px] border border-brand-paper/15 p-4 has-[:checked]:border-brand-accent-text has-[:checked]:bg-brand-accent/5"
                                        >
                                            <input
                                                type="radio"
                                                name="role"
                                                value={role.key}
                                                defaultChecked={role.key === "member"}
                                                // color-scheme tells the browser to draw its own
                                            // radio dark: unchecked it was a white
                                            // circle on a dark panel, the one part of
                                            // the row still in the light theme.
                                            className="mt-1 size-4 shrink-0 accent-brand-accent-text [color-scheme:dark]"
                                            />

                                            <span className="min-w-0">
                                                <span className="block font-semibold">{role.name}</span>
                                                <span className="mt-1 block text-sm leading-6 text-[#A8A39A]">
                                                    {role.summary}
                                                </span>
                                            </span>
                                        </label>
                                    ))}
                                </div>

                                <p className="pt-1 text-sm text-[#D9D4C8]">
                                    They get an email with a link. No password to set up.
                                </p>
                            </fieldset>

                            <Button
                                size="lg"
                                type="submit"
                                disabled={isSubmitting}
                                variant="primary"
                            >
                                {isSubmitting ? "Sending…" : "Send the invite"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card className="mt-8 border-brand-paper/10 bg-[#24221F] text-brand-paper">
                    <CardHeader>
                        <CardTitle>Current members</CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {members.length === 0 ? (
                            <p className="text-sm text-[#A8A39A]">
                                No team members found.
                            </p>
                        ) : (
                            members.map((member) => (
                                <div key={member.user_id}>
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-center gap-3">
                                            <UserAvatar
                                                initials={initialsFor("", member.email ?? "")}
                                            />

                                            <div>
                                                <p className="font-medium">
                                                    {member.email ?? "Email unavailable"}
                                                </p>

                                                <Badge
                                                    variant="outline"
                                                    className={`mt-2 ${roleBadgeClass(
                                                        member.role,
                                                    )}`}
                                                >
                                                    {roleName(member.role)}
                                                </Badge>
                                            </div>
                                        </div>

                                        {member.role !== "owner" && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Select
                                                    value={member.role}
                                                    onValueChange={(value) =>
                                                        changeRole(
                                                            member.user_id,
                                                            value as "admin" | "member",
                                                        )
                                                    }
                                                    disabled={activeId === member.user_id}
                                                >
                                                    <SelectTrigger data-dark="true" className="w-32 border-brand-paper/25 bg-transparent text-brand-paper">
                                                        <SelectValue className="capitalize" />
                                                    </SelectTrigger>

                                                    <SelectContent>
                                                        {invitableRoles.map((role) => (
                                                            <SelectItem
                                                                key={role.key}
                                                                value={role.key}
                                                            >
                                                                {role.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>

                                                <Button
                                                    type="button"
                                                    disabled={activeId === member.user_id}
                                                    onClick={() =>
                                                        setConfirmationAction({
                                                            type: "member",
                                                            id: member.user_id,
                                                        })
                                                    }
                                                    variant="danger"
                                                    size="sm"
                                                    // The destructive red is mixed for a
                                                    // paper page; on #24221F it lands at
                                                    // 2.3:1. Still clearly the dangerous
                                                    // button, and now readable.
                                                >
                                                    Remove
                                                </Button>
                                            </div>
                                        )}
                                    </div>

                                    <Separator className="mt-4" />
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>

                <Card className="mt-8 border-brand-paper/10 bg-[#24221F] text-brand-paper">
                    <CardHeader>
                        <CardTitle>Pending invitations</CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {pendingInvitations.length === 0 ? (
                            <p className="text-sm text-[#A8A39A]">
                                No pending invitations.
                            </p>
                        ) : (
                            pendingInvitations.map((invitation) => (
                                <div key={invitation.id}>
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <p className="font-medium">{invitation.email}</p>

                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                                <Badge variant="secondary" className="bg-brand-paper/10 text-brand-paper">
                                                    {invitation.role === "owner"
                                                        ? "Hand-over"
                                                        : roleName(invitation.role)}
                                                </Badge>

                                                <span className="text-sm text-[#A8A39A]">
                                                    Sent{" "}
                                                    {new Date(invitation.created_at).toLocaleDateString(
                                                        "en-GB",
                                                    )}
                                                </span>

                                                <span
                                                    className={`text-sm ${
                                                        new Date(invitation.expires_at) < new Date()
                                                            ? "font-medium text-[#FFD23F]"
                                                            : "text-[#A8A39A]"
                                                    }`}
                                                >
                                                    {new Date(invitation.expires_at) < new Date()
                                                        ? "Expired"
                                                        : `Expires ${new Date(
                                                              invitation.expires_at,
                                                          ).toLocaleDateString("en-GB")}`}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button
                                                type="button"
                                                disabled={activeId === invitation.id}
                                                onClick={() => sendAgain(invitation.id)}
                                                variant="onInk"
                                                size="sm"
                                            >
                                                {activeId === invitation.id ? "Sending…" : "Send again"}
                                            </Button>

                                            <Button
                                                type="button"
                                                disabled={activeId === invitation.id}
                                                onClick={() =>
                                                    setConfirmationAction({
                                                        type: "invitation",
                                                        id: invitation.id,
                                                    })
                                                }
                                                variant="onInk"
                                                size="sm"
                                            >
                                                Cancel
                                            </Button>
                                        </div>
                                    </div>

                                    <Separator className="mt-4" />
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>

                <Card
                    id="hand-over"
                    className={`mt-8 scroll-mt-28 bg-[#24221F] text-brand-paper ${suggestHandOver ? "border-brand-accent-text/40 ring-2 ring-brand-accent-text/15" : "border-brand-paper/10"}`}
                >
                    <CardHeader>
                        <CardTitle>Hand over this business</CardTitle>
                        <p className="text-sm text-[#D9D4C8]">
                            {suggestHandOver
                                ? "Finished setting this business up? Send it to the owner. When they accept, they become owner and you leave the team."
                                : "Pass ownership to someone else. When they accept, they become owner and you leave the team."}
                        </p>
                    </CardHeader>

                    <CardContent>
                        <form onSubmit={handleHandOver} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                            <div className="flex-1 space-y-2">
                                <Label htmlFor="ownerEmail">New owner&apos;s email</Label>
                                <Input
                                    className={FIELD}
                                    id="ownerEmail"
                                    name="ownerEmail"
                                    type="email"
                                    required
                                    placeholder="owner@example.com"
                                />
                            </div>

                            <Button variant="primary" size="lg" type="submit" disabled={isHandingOver}>
                                {isHandingOver ? "Creating link…" : "Send hand-over"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Dialog
                    open={confirmationAction !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setConfirmationAction(null);
                        }
                    }}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>
                                {confirmationAction?.type === "member"
                                    ? "Remove team member?"
                                    : "Revoke invitation?"}
                            </DialogTitle>

                            <DialogDescription>
                                {confirmationAction?.type === "member"
                                    ? "This person will lose access to this business."
                                    : "This invitation will no longer be valid."}
                            </DialogDescription>
                        </DialogHeader>

                        <DialogFooter>
                            <Button
                                size="lg"
                                type="button"
                                variant="onInk"
                                onClick={() => setConfirmationAction(null)}
                                disabled={activeId !== ""}
                            >
                                Cancel
                            </Button>

                            <Button
                                size="lg"
                                type="button"
                                variant="danger"
                                onClick={confirmAction}
                                disabled={activeId !== ""}
                            >
                                {activeId !== "" ? "Processing…" : "Confirm"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
                  </div>

                  <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
                      <StaffGuideCard businessId={businessId} />
                      <WhoCanDoWhat />
                  </aside>
                </div>
            </div>
        </div>
    );
}