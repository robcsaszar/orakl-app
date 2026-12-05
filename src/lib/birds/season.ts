import type { EventKind } from "./event";
import type { ModifierId } from "./modifiers";

export const KIND_SEASONS: Record<EventKind, number[]> = {
  skein: [1.2, 1.2, 1.8, 1.8, 1.0, 0.5, 0.4, 0.6, 1.6, 2.0, 2.0, 1.4],
  murmuration: [2.0, 1.8, 1.2, 0.7, 0.4, 0.3, 0.3, 0.4, 0.8, 1.4, 2.0, 2.0],
  soar: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  raptor: [0.7, 0.7, 0.9, 1.0, 1.1, 1.2, 1.3, 1.5, 1.5, 1.1, 0.8, 0.7],
};

const MOD: Partial<Record<ModifierId, number[]>> = {
  kettle: [0.2, 0.2, 0.5, 0.6, 0.6, 0.8, 1.2, 3.0, 3.0, 1.2, 0.3, 0.2],
  giant: [1.6, 1.4, 1.0, 0.6, 0.4, 0.3, 0.3, 0.4, 0.8, 1.2, 1.6, 1.8],
  funnel: [1.5, 1.4, 1.0, 0.8, 0.6, 0.5, 0.5, 0.6, 1.0, 1.3, 1.5, 1.6],
  landing: [1.0, 1.0, 1.5, 1.5, 1.0, 0.7, 0.7, 0.8, 1.4, 1.6, 1.6, 1.2],
};

export function modSeason(mod: ModifierId, month: number): number {
  return MOD[mod]?.[((month % 12) + 12) % 12] ?? 1;
}
