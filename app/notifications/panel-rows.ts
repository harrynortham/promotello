import type { NotificationRow } from "@/components/site/notification-row";

// Beside actions.ts rather than inside it: a "use server" file may
// only export async functions, so the number and the shape live here.

// 229: "the latest 20". Everything older is behind See everything.
export const PANEL_ROWS = 20;

// The panel also needs which place a row is about, so its chips can
// filter by one.
export type PanelRow = NotificationRow & { businessId: string | null };
