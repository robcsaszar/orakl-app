import { MOCK_NAMES } from "./fixtures.js";

export const CAST_MAX = 20;

export type CastRow = { nickname: string; role: "player" | "observer" };

export function parseCast(raw: string | null): CastRow[] | null {
  if (!raw) return null;
  const rows: CastRow[] = [];
  for (const part of raw.split(",")) {
    const i = part.indexOf(":");
    if (i < 0) return null;
    // WHY: docs/adr/0041-client-session-state-rules.md
    const nickname = decodeURIComponent(part.slice(0, i));
    const roleRaw = part.slice(i + 1);
    const role: CastRow["role"] =
      roleRaw === "observer" ? "observer" : "player";
    rows.push({ nickname, role });
  }
  return rows.length > 0 ? rows.slice(0, CAST_MAX) : null;
}

export function serializeCast(rows: CastRow[]): string {
  return rows
    .map((r) => `${encodeURIComponent(r.nickname)}:${r.role}`)
    .join(",");
}

export function defaultCast(count = 4): CastRow[] {
  return Array.from({ length: Math.max(1, count) }, (_, i) => ({
    nickname: MOCK_NAMES[i % MOCK_NAMES.length],
    role: "player" as const,
  }));
}

export function randomCastRow(existing: CastRow[]): CastRow {
  const used = new Set(existing.map((r) => r.nickname));
  const available = MOCK_NAMES.filter((n) => !used.has(n));
  const nickname =
    available.length > 0
      ? available[Math.floor(Math.random() * available.length)]
      : `Player ${existing.length + 1}`;
  const role: CastRow["role"] = Math.random() < 0.75 ? "player" : "observer";
  return { nickname, role };
}
