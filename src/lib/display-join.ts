import type { Player } from "@orakl/protocol";

export interface JoinRoster {
  shown: Player[];
  overflow: number;
  joined: number;
}

export const JOIN_ROSTER_MAX = 10;

export function joinRoster(
  players: Player[],
  cap = JOIN_ROSTER_MAX,
): JoinRoster {
  const approved = players.filter((p) => p.status !== "pending");
  const shownCap = Math.max(0, Math.min(JOIN_ROSTER_MAX, cap));
  return {
    shown: approved.slice(0, shownCap),
    overflow: Math.max(0, approved.length - shownCap),
    joined: approved.length,
  };
}

export function qrSvgCurrentColor(svg: string): string {
  return svg.replace(/stroke="#[0-9a-fA-F]{3,8}"/, 'stroke="currentColor"');
}
