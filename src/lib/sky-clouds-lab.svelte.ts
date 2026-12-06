import {
  CLOUD_SETTINGS,
  type CloudMotion,
  type CloudPainter,
  type CloudSettings,
  type SkyCloud,
} from "@/lib/sky-clouds";
import { type Change, createHistory } from "@/lib/sky-history.svelte";

export const cloudLab = $state({
  active: false,
  paused: false,
  editing: -1,
  bare: false,
  tags: false,
  wind: null as number | null,
  daySeed: null as number | null,
  rate: 1,
  skyShare: 1,
  settings: structuredClone(CLOUD_SETTINGS) as CloudSettings,
});

export const cloudStage = {
  clouds: [] as SkyCloud[],
  motion: null as CloudMotion | null,
  live: new Set<number>(),
  els: new Map<number, HTMLElement>(),
  painters: new Map<number, CloudPainter>(),
  repaint: (_id?: number) => {},
  clock: 0,
  painted: new Set<(id: number) => void>(),
};

const crossing = (c: SkyCloud) => c.dur / (cloudStage.motion?.pace ?? 1);

export function cloudProgress(id: number): number {
  const c = cloudStage.clouds.find((x) => x.id === id);
  const t = cloudStage.els.get(id)?.getAnimations()[0]?.currentTime;
  if (!c || typeof t !== "number") return 0;
  const dur = crossing(c);
  return ((((t / 1000 - c.delay) % dur) + dur) % dur) / dur;
}

export function setCloudProgress(id: number, p: number) {
  const c = cloudStage.clouds.find((x) => x.id === id);
  const anim = cloudStage.els.get(id)?.getAnimations()[0];
  if (!c || !anim) return;
  const dur = crossing(c);
  let t = c.delay + (((p % 1) + 1) % 1) * dur;
  while (t < 0) t += dur;
  anim.currentTime = t * 1000;
}

export function progressForCentre(id: number, x: number): number {
  const el = cloudStage.els.get(id);
  if (!el) return 0;
  const W = window.innerWidth;
  const w = el.offsetWidth;
  const travel = 1.1 * (W + w);
  const left = x - w / 2;
  return (cloudStage.motion?.dir ?? 1) > 0
    ? (left + 1.1 * w) / travel
    : (1.1 * W - left) / travel;
}

export function showCloud(id: number) {
  setCloudProgress(id, progressForCentre(id, window.innerWidth / 2));
}

export function cloudEdit(id: number) {
  const edits = cloudLab.settings.edits;
  if (!edits[id]) edits[id] = {};
  return edits[id];
}

export const ALL_CLOUDS = -1;

export function cloudSnapshot(id: number): string {
  return JSON.stringify(
    id === ALL_CLOUDS
      ? cloudLab.settings.model
      : (cloudLab.settings.edits[id] ?? {}),
  );
}

const history = createHistory(
  "orakl-cloud-lab-history",
  cloudSnapshot,
  (id, state) => {
    const value = JSON.parse(state);
    if (id === ALL_CLOUDS) cloudLab.settings.model = value;
    else if (Object.keys(value).length) cloudLab.settings.edits[id] = value;
    else delete cloudLab.settings.edits[id];
  },
);

export type CloudChange = Change;
export const loadCloudHistory = history.load;
export const logCloudChange = history.log;
export const goToCloudChange = history.goTo;
export const undoCloud = history.undo;
export const redoCloud = history.redo;
export const clearCloudHistory = history.clear;
export const clearAllCloudHistory = history.clearAll;
export const cloudHistoryIds = history.ids;
export const cloudHistory = history.of;
