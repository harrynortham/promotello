"use client";

import Link from "next/link";
import { useState } from "react";
import { FiCheck, FiPlus } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { createClient } from "@/utils/supabase/client";
import { welcomeNewFollower } from "./follow-actions";

type FollowButtonProps = {
    businessId: string;
    initialFollowing: boolean;
    isSignedIn: boolean;
    size?: React.ComponentProps<typeof Button>["size"];
    // Mockup 142 makes Follow the main action on a place's page. The
    // other screens that draw this keep the outline.
    tone?: "outline" | "ink";
};

// Follow a business to get an email when it posts a new offer.
export function FollowButton({
    businessId,
    initialFollowing,
    isSignedIn,
    size = "md",
    tone = "outline",
    // Where to come back to after signing in. The shop's page, where
    // one is known: /businesses/<id> still works and still redirects,
    // but it spends a hop on somebody who is already mid-task.
    returnTo,
}: FollowButtonProps & { returnTo?: string }) {
    const [following, setFollowing] = useState(initialFollowing);
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);

    if (!isSignedIn) {
        return (
            <Button
                render={<Link href={`/login?next=${encodeURIComponent(returnTo ?? `/businesses/${businessId}`)}`} />}
                nativeButton={false}
                // The tone the page asked for. Signed out this used to
                // be an outline whatever it was told, so a page that
                // wanted an ink Follow got a different button
                // depending on who was looking at it.
                variant={tone}
                size={size}
                title="Get an email when they post a new offer"
            >
                <FiPlus aria-hidden="true" />
                Follow
            </Button>
        );
    }

    async function toggle() {
        setPending(true);
        setFailed(false);

        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();

        const { error } = !user
            ? { error: new Error("Signed out") }
            : following
                ? await supabase.from("business_followers").delete().eq("business_id", businessId).eq("user_id", user.id)
                : await supabase.from("business_followers").insert({ business_id: businessId, user_id: user.id });

        if (error) {
            setFailed(true);
        } else {
            if (!following) {
                // Fire and forget: the welcome email mustn't hold up the button.
                welcomeNewFollower(businessId).catch(() => {});
            }

            setFollowing(!following);
        }

        setPending(false);
    }

    return (
        <Button
            type="button"
            onClick={toggle}
            disabled={pending}
            // Following is the settled state and keeps its tinted
            // outline; the ask is the one the page gets to style.
            variant={following ? "outline" : tone}
            size={size}
            aria-pressed={following}
            title={following ? "You'll get an email when they post a new offer. Click to unfollow." : "Get an email when they post a new offer"}
            className={following ? "border-brand-accent-text/40 bg-brand-accent/10 text-[#C2341F] hover:bg-brand-accent/15" : undefined}
        >
            {following ? <FiCheck aria-hidden="true" /> : <FiPlus aria-hidden="true" />}
            {failed ? "Try again" : following ? "Following" : "Follow"}
        </Button>
    );
}
