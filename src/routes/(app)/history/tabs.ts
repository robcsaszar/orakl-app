export const HISTORY_TABS = ["solo", "multiplayer"] as const;
export type HistoryTab = (typeof HISTORY_TABS)[number];

export function parseHistoryTab(tabParam: string | null): HistoryTab | null {
  return (HISTORY_TABS as readonly string[]).includes(tabParam ?? "")
    ? (tabParam as HistoryTab)
    : null;
}
