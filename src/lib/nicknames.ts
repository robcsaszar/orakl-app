import { GAME } from "data/game.settings.js";
import list from "data/nicknames.json";

export const NICKNAMES: readonly string[] = list;

export function randomNickname(
  pool: readonly string[] = NICKNAMES,
  current = "",
  rng: () => number = Math.random,
): string {
  const fits = pool.filter((n) => n.length <= GAME.player.maxNicknameLength);
  const fresh = fits.filter((n) => n !== current);
  const choices = fresh.length > 0 ? fresh : fits;
  return choices[Math.floor(rng() * choices.length)] ?? "";
}
