import { getStorageItem, setStorageItem } from "@/lib/storage.js";
import type { PlayerSessionView } from "@/lib/svelte/player-session-view.js";

// WHY: docs/adr/0044-route-and-page-rules.md
function readCollapsed(): boolean {
  try {
    return getStorageItem("orakl-toolbox-rail") === "collapsed";
  } catch {
    return false;
  }
}

export const toolboxRail = $state<{
  session: PlayerSessionView | null;
  collapsed: boolean;
}>({
  session: null,
  collapsed: readCollapsed(),
});

export function registerToolboxRail(session: PlayerSessionView): () => void {
  toolboxRail.session = session;
  return () => {
    if (toolboxRail.session === session) toolboxRail.session = null;
  };
}

export function pendingCount(session: PlayerSessionView | null): number {
  if (!session) return 0;
  return session.players.filter((p) => p.status === "pending").length;
}

export function toggleToolboxRail(): void {
  toolboxRail.collapsed = !toolboxRail.collapsed;
  setStorageItem(
    "orakl-toolbox-rail",
    toolboxRail.collapsed ? "collapsed" : "expanded",
  );
}
