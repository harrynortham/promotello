"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { FiBell, FiTrash2 } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { NOTIFICATIONS_CHANGED } from "@/components/site/use-unread-notifications";
import { NotificationRowItem, type NotificationRow } from "@/components/site/notification-row";
import { deleteNotification, markAllNotificationsRead, markNotificationRead } from "./actions";

export type { NotificationRow } from "@/components/site/notification-row";

// The list, and the three things a person does to it. Each change shows
// at once and is then confirmed by the server: marking something read is
// not worth watching a spinner for.
//
// Reading and deleting also refresh the route and tell the header, so
// the dot on the avatar agrees with the list without a reload.
export function NotificationList({
    notifications,
    showBusinessNames,
    pageSize,
}: {
    notifications: NotificationRow[];
    showBusinessNames: boolean;
    pageSize: number;
}) {
    const router = useRouter();
    const [, startTransition] = useTransition();

    // The header is above this list, not inside it, and nothing it
    // listens to has changed: the route is the same one.
    function tellTheHeader() {
        router.refresh();
        window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    }

    const [shown, setShown] = useState(pageSize);

    type Change = { kind: "read"; id: string } | { kind: "read-all" } | { kind: "delete"; id: string };

    const [rows, apply] = useOptimistic(notifications, (current: NotificationRow[], change: Change) => {
        if (change.kind === "delete") return current.filter((row) => row.id !== change.id);

        const stamp = new Date().toISOString();

        return current.map((row) =>
            change.kind === "read-all" || row.id === change.id ? { ...row, readAt: row.readAt ?? stamp } : row,
        );
    });

    const unread = rows.filter((row) => !row.readAt).length;
    const visible = rows.slice(0, shown);

    function read(id: string) {
        startTransition(async () => {
            apply({ kind: "read", id });
            await markNotificationRead(id);
            tellTheHeader();
        });
    }

    if (rows.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-brand-ink/20 bg-white px-6 py-14 text-center">
                <span
                    aria-hidden="true"
                    className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-accent/10 text-brand-accent-text"
                >
                    <FiBell className="size-5" />
                </span>

                <p className="mx-auto mt-4 max-w-md leading-7 text-brand-ink/65">
                    Nothing yet. We&apos;ll tell you here when something happens with your
                    offers, stamp cards and the places you follow.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {unread > 0 && (
                <div className="flex justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            startTransition(async () => {
                                apply({ kind: "read-all" });
                                await markAllNotificationsRead();
                                tellTheHeader();
                            })
                        }
                    >
                        Mark all as read
                    </Button>
                </div>
            )}

            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {visible.map((row) => (
                    <NotificationRowItem
                        key={row.id}
                        row={row}
                        onOpen={(opened) => !opened.readAt && read(opened.id)}
                        trailing={
                            <>
                                {/* Somewhere to go marks it read on the
                                    way; a row with nowhere needs its own
                                    button. */}
                                {!row.href && !row.readAt && (
                                    <Button type="button" variant="quiet" size="sm" onClick={() => read(row.id)}>
                                        Mark as read
                                    </Button>
                                )}

                                <Button
                                    type="button"
                                    variant="quiet"
                                    size="sm"
                                    aria-label={`Delete notification: ${row.title}`}
                                    onClick={() =>
                                        startTransition(async () => {
                                            apply({ kind: "delete", id: row.id });
                                            await deleteNotification(row.id);
                                            tellTheHeader();
                                        })
                                    }
                                >
                                    <FiTrash2 aria-hidden="true" className="size-4" />
                                </Button>
                            </>
                        }
                    />
                ))}
            </ul>

            {rows.length > shown && (
                <div className="flex justify-center">
                    <Button type="button" variant="outline" onClick={() => setShown(shown + pageSize)}>
                        Show more
                    </Button>
                </div>
            )}
        </div>
    );
}
