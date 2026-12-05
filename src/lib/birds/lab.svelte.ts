import { createHistory } from "@/lib/sky-history.svelte";
import { type BirdSettings, defaultBirdSettings } from "./settings";

export const birdLab = $state<{
  active: boolean;
  settings: BirdSettings;
}>({
  active: false,
  settings: defaultBirdSettings(),
});

export const BIRDS = 0;

export const birdHistory = createHistory(
  "orakl-bird-lab-history",
  () => JSON.stringify(birdLab.settings),
  (_id, state) => {
    birdLab.settings = JSON.parse(state);
  },
);

export function birdValue(settings: BirdSettings, path: (string | number)[]) {
  let at: unknown = settings;
  for (const key of path) at = (at as Record<string | number, unknown>)?.[key];
  return at;
}

export function setBirdValue(
  path: (string | number)[],
  label: string,
  value: unknown,
) {
  const before = birdHistory.snapshot(BIRDS);
  let at = birdLab.settings as unknown as Record<string | number, unknown>;
  for (const key of path.slice(0, -1))
    at = at[key] as Record<string | number, unknown>;
  at[path[path.length - 1] as string | number] = value;
  birdHistory.log(BIRDS, label, before);
}
