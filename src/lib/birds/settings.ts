import type { SkyPhase } from "@orakl/shared";
import type { EventKind } from "./event";
import { type ModifierId, ONE_CHANCE, TWO_CHANCE } from "./modifiers";
import { PALETTES, SCENARIOS, type Scenario } from "./phases";
import type { Palette } from "./render";
import { KIND_SEASONS } from "./season";

export const RANGES: Record<EventKind, KindLimits> = {
  skein: { count: [15, 80], depth: [16, 260] },
  murmuration: { count: [100, 2500], depth: [30, 120] },
  soar: { count: [2, 60], depth: [20, 160] },
  raptor: { count: [1, 6], depth: [30, 120] },
};

export const LIMITS: Record<EventKind, KindLimits> = {
  skein: { count: [15, 40], depth: [60, 120] },
  murmuration: { count: [200, 2500], depth: [35, 110] },
  soar: { count: [3, 9], depth: [20, 160] },
  raptor: { count: [1, 6], depth: [30, 120] },
};

export interface KindLimits {
  count: [number, number];
  depth: [number, number];
}

export interface BirdSettings {
  scenarios: Record<SkyPhase, Scenario>;
  palettes: Record<SkyPhase, Palette>;
  twistShare: Record<EventKind, number>;
  twoTwists: number;
  twists: Partial<Record<ModifierId, number>>;
  seasons: Record<EventKind, number[]>;
  limits: Record<EventKind, KindLimits>;
  scale: number;
}

export function defaultBirdSettings(): BirdSettings {
  return {
    scenarios: structuredClone(SCENARIOS),
    palettes: structuredClone(PALETTES),
    twistShare: {
      skein: ONE_CHANCE,
      murmuration: ONE_CHANCE,
      soar: ONE_CHANCE,
      raptor: ONE_CHANCE,
    },
    twoTwists: TWO_CHANCE,
    twists: {},
    seasons: structuredClone(KIND_SEASONS),
    limits: structuredClone(LIMITS),
    scale: 1,
  };
}

export type SavedBirdSettings = Partial<Omit<BirdSettings, "scenarios">> & {
  scenarios?: Partial<
    Record<SkyPhase, Partial<Scenario> & { interval?: [number, number] }>
  >;
  oneTwist?: number;
};

export function readBirdSettings(saved: SavedBirdSettings): BirdSettings {
  const base = defaultBirdSettings();
  const { scenarios, oneTwist, ...rest } = saved;
  const out: BirdSettings = { ...base, ...rest };
  for (const phase of Object.keys(base.scenarios) as SkyPhase[]) {
    const { interval, ...kept } = scenarios?.[phase] ?? {};
    const scenario = { ...base.scenarios[phase], ...kept };
    scenario.events = scenario.events.map(({ kind, weight }) => ({
      kind,
      weight,
    }));
    if (kept.perHour === undefined && interval) {
      const wait = (interval[0] + interval[1]) / 2;
      scenario.perHour = wait >= 1 ? Math.round(3600 / wait) : 0;
    }
    out.scenarios[phase] = scenario;
  }
  if (!saved.twistShare && typeof oneTwist === "number")
    for (const kind of Object.keys(out.twistShare) as EventKind[])
      out.twistShare[kind] = oneTwist;
  out.twistShare = { ...base.twistShare, ...out.twistShare };
  out.seasons = { ...base.seasons, ...out.seasons };
  out.limits = { ...base.limits, ...out.limits };
  return out;
}
