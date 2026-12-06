import { createHistory } from "@/lib/sky-history.svelte";
import {
  STAR_SETTINGS,
  type StarEventKind,
  type StarSettings,
} from "@/lib/sky-stars";

export const starLab = $state<{
  active: boolean;
  paused: boolean;
  settings: StarSettings;
}>({
  active: false,
  paused: false,
  settings: structuredClone(STAR_SETTINGS),
});

export const starSettings = (): StarSettings =>
  starLab.active ? starLab.settings : STAR_SETTINGS;

export const starStage: {
  send: (kind: StarEventKind) => void;
  clear: () => void;
} = { send: () => {}, clear: () => {} };

export const STARS = 0;

export const starHistory = createHistory(
  "orakl-star-lab-history",
  () => JSON.stringify(starLab.settings),
  (_id, state) => {
    starLab.settings = JSON.parse(state);
  },
);

export function starValue(settings: StarSettings, path: (string | number)[]) {
  let at: unknown = settings;
  for (const key of path) at = (at as Record<string | number, unknown>)?.[key];
  return at;
}

export function setStarValue(
  path: (string | number)[],
  label: string,
  value: unknown,
) {
  const before = starHistory.snapshot(STARS);
  let at = starLab.settings as unknown as Record<string | number, unknown>;
  for (const key of path.slice(0, -1))
    at = at[key] as Record<string | number, unknown>;
  at[path[path.length - 1] as string | number] = value;
  starHistory.log(STARS, label, before);
}

export function loadStarSettings(data: Partial<StarSettings>) {
  if (typeof data.count !== "number") throw new Error("not saved stars");
  const base = structuredClone(STAR_SETTINGS);
  starLab.settings = {
    ...base,
    ...data,
    shooting: { ...base.shooting, ...data.shooting },
    shower: { ...base.shower, ...data.shower },
    satellite: { ...base.satellite, ...data.satellite },
    comet: { ...base.comet, ...data.comet },
    aurora: { ...base.aurora, ...data.aurora },
    constellations: { ...base.constellations, ...data.constellations },
  };
}
