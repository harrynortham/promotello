"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { createClient } from "@/utils/supabase/client";

// The customer's wallet, kept up to date while it is open.
//
// A stamp lands on the card itself (components/live-stamp-card.tsx):
// the numbers move and nothing else has to. The two things this is for
// are changes the card cannot draw on its own.
//
// A card arrives. When a closed card fills, the business's new card is
// put in their wallet in the same breath
// (20261226090000_a_closed_card_gets_one_last_lap.sql), and a card that
// is not on the page cannot add itself to it.
//
// A card finishes. It goes grey where it stands, but it also belongs
// under the cards they are still collecting on, and it is the server
// that puts the list in that order.
//
// Both are the page as a whole being out of date, so both ask the
// server for it again. Realtime sends a row only to a client whose RLS
// lets it read the row, and stamp_cards_select_own says these are
// theirs.
//
// A stamp landing is the third, and it is the list's alone:
// everyChange. On the list the cards are drawn by the server, so a
// stamp added at a counter moves nothing until the server is asked
// again -- it changes the count, the order and whether a reward is
// waiting. On a card's own page the card is live and holds its own
// count, and asking the server there is how a late answer walked that
// count backwards ("a late answer about the card cannot undo a stamp
// that has landed").

export function StampCardCardsLive({
    userId,
    everyChange = false,
}: {
    userId: string;
    everyChange?: boolean;
}) {
    const router = useRouter();

    useEffect(() => {
        const supabase = createClient();
        let watching = true;

        const catchUp = () => {
            if (watching) router.refresh();
        };

        const theirs = {
            schema: "public",
            table: "stamp_cards",
            filter: `user_id=eq.${userId}`,
        } as const;

        // A phone that went into a pocket and came out again: the
        // socket may have gone with it, and what was handed over in
        // between is exactly what they are holding the phone out to
        // show. The card itself does the same (live-stampCard-card.tsx).
        const onVisible = () => {
            if (document.visibilityState === "visible") catchUp();
        };

        document.addEventListener("visibilitychange", onVisible);

        // Joined after a breath: a component that mounts, unmounts and
        // mounts again hands the second channel the subscription the
        // first is taking down, and it then hears nothing. The same
        // reason as in components/live-stampCard-card.tsx.
        let channel: RealtimeChannel | null = null;

        const joining = setTimeout(() => {
            channel = supabase
                .channel(`stamp card-cards-${userId}-${Math.random().toString(36).slice(2)}`)
                .on("postgres_changes", { event: "INSERT", ...theirs }, catchUp)
                .on("postgres_changes", { event: "UPDATE", ...theirs }, ({ new: row }) => {
                    // A card finishing changes the list around it. On
                    // a list, so does every stamp.
                    if (everyChange || row.finished_at != null) catchUp();
                })
                // The seconds between the server drawing this list and
                // the channel being ready are the seconds somebody is
                // being served in. Asking once, now that it is
                // listening, covers anything that happened in them.
                .subscribe((status) => {
                    if (status === "SUBSCRIBED") catchUp();
                });
        }, 100);

        return () => {
            watching = false;
            clearTimeout(joining);
            document.removeEventListener("visibilitychange", onVisible);
            if (channel) void supabase.removeChannel(channel);
        };
    }, [userId, everyChange, router]);

    return null;
}
