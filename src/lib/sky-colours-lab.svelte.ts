import {
  effectiveThemeForPhase,
  LOGO_SCHEDULE,
  PHASE_CONFIG,
  SKY_PHASES,
  SKY_SCHEDULE,
  type SkyPhase,
  THEME_LABELS,
} from "@orakl/shared";
import { CLOUD_TINT, PHASE_STOPS } from "@/lib/constants/phase-stops.constants";
import { createHistory } from "@/lib/sky-history.svelte";

export const SCENE_W = 64;
export const SCENE_H = 70;

export type SceneKind =
  | "sun"
  | "moon"
  | "sparkle"
  | "star"
  | "cloud"
  | "streak"
  | "birds";

export interface SceneItem {
  kind: SceneKind;
  x: number;
  y: number;
  size: number;
  turn: number;
  seed: number;
}

export type SkyScene = SceneItem[];

export const SCENE_KINDS: Record<
  SceneKind,
  { label: string; hint: string; turns: boolean; rolls: boolean }
> = {
  sun: {
    label: "Sun",
    hint: "A disc with a soft halo.",
    turns: false,
    rolls: false,
  },
  moon: {
    label: "Moon",
    hint: "A crescent. Turn it to tip the horns.",
    turns: true,
    rolls: false,
  },
  sparkle: {
    label: "Sparkle",
    hint: "A four-point star, for one bright star.",
    turns: true,
    rolls: false,
  },
  star: {
    label: "Star",
    hint: "A small round star.",
    turns: false,
    rolls: false,
  },
  cloud: {
    label: "Cloud",
    hint: "A small cloud. Roll again for another shape.",
    turns: false,
    rolls: true,
  },
  streak: {
    label: "Shooting star",
    hint: "A still streak of light. Turn it to aim it.",
    turns: true,
    rolls: false,
  },
  birds: { label: "Birds", hint: "Two far birds.", turns: true, rolls: false },
};

export const SCENE_MAX = 12;

interface ShortScene {
  body: { kind: "sun" | "moon" | "none"; x: number; y: number };
  stars: [number, number, number][];
}

const STAR_RADIUS = 0.7;

export function sceneItems(short: ShortScene): SkyScene {
  const items: SkyScene = short.stars.map(([x, y, r]) => ({
    kind: "star",
    x,
    y,
    size: +(r / STAR_RADIUS).toFixed(2),
    turn: 0,
    seed: 0,
  }));
  if (short.body.kind !== "none")
    items.push({
      kind: short.body.kind,
      x: short.body.x,
      y: short.body.y,
      size: 1,
      turn: 0,
      seed: 0,
    });
  return items;
}

export const SKY_SCENES: Record<SkyPhase, SkyScene> = {
  night: sceneItems({
    body: { kind: "moon", x: 25, y: 29 },
    stars: [
      [11.5, 19, 0.7],
      [42, 13, 0.8],
      [55, 37, 0.7],
      [24, 45.5, 0.6],
    ],
  }),
  dawn: [
    { kind: "star", x: 13.8, y: 16, size: 0.86, turn: 0, seed: 0 },
    { kind: "sun", x: 32, y: 73.5, size: 1, turn: 0, seed: 0 },
    { kind: "star", x: 46.5, y: 30.9, size: 1, turn: 0, seed: 92876141 },
    { kind: "sparkle", x: 42.4, y: 9.4, size: 0.6, turn: 0, seed: 238405563 },
  ],
  morning: sceneItems({ body: { kind: "sun", x: 32, y: 54 }, stars: [] }),
  noon: sceneItems({ body: { kind: "sun", x: 32, y: 16 }, stars: [] }),
  evening: sceneItems({ body: { kind: "sun", x: 32, y: 45.5 }, stars: [] }),
  sunset: sceneItems({ body: { kind: "sun", x: 32, y: 73.5 }, stars: [] }),
  dusk: [
    { kind: "star", x: 45.8, y: 13.1, size: 1, turn: 0, seed: 0 },
    { kind: "star", x: 15, y: 27.7, size: 0.71, turn: 0, seed: 0 },
    { kind: "moon", x: 32, y: 35, size: 1, turn: 0, seed: 0 },
    { kind: "sun", x: 32, y: 78, size: 1, turn: 0, seed: 19057661 },
  ],
};

export interface SkyLook {
  stops: { offsets: number[]; colors: string[] };
  tint: [string, string];
  theme: "dark" | "light";
  logo: "dark" | "light";
  logoShape: "wordmark" | "mark";
  starOpacity: number;
  birdOpacity: number;
  cloudOpacity: number;
  hours: [number, number] | null;
  scene: SkyScene;
}

export interface CustomPhase {
  label: string;
  base: SkyPhase;
  inPicker: boolean;
}

export interface SkyColours {
  looks: Record<string, SkyLook>;
  custom: Record<string, CustomPhase>;
}

function codeLook(phase: SkyPhase): SkyLook {
  return structuredClone({
    stops: PHASE_STOPS[phase],
    tint: CLOUD_TINT[phase],
    theme: PHASE_CONFIG[phase].theme,
    logo: LOGO_SCHEDULE[phase],
    logoShape: "wordmark",
    starOpacity: PHASE_CONFIG[phase].starOpacity,
    birdOpacity: PHASE_CONFIG[phase].birdOpacity,
    cloudOpacity: 1,
    hours: SKY_SCHEDULE[phase],
    scene: SKY_SCENES[phase],
  }) as SkyLook;
}

export function defaultSkyColours(): SkyColours {
  return {
    looks: Object.fromEntries(SKY_PHASES.map((p) => [p, codeLook(p)])),
    custom: {},
  };
}

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export const skyLab = $state<{
  active: boolean;
  colours: SkyColours;
  showing: string | null;
  logoShape: "wordmark" | "mark" | null;
}>({
  active: false,
  colours: defaultSkyColours(),
  showing: null,
  logoShape: null,
});

const isPhase = (key: string): key is SkyPhase =>
  (SKY_PHASES as readonly string[]).includes(key);

export function skyLookOf(key: string): SkyLook | null {
  return skyLab.active ? (skyLab.colours.looks[key] ?? null) : null;
}

function liveLook(phase: SkyPhase): SkyLook | null {
  return skyLookOf(skyLab.showing ?? phase) ?? skyLookOf(phase);
}

export const skyStops = (phase: SkyPhase) =>
  liveLook(phase)?.stops ?? PHASE_STOPS[phase];

export const skyTint = (phase: SkyPhase): readonly [string, string] =>
  liveLook(phase)?.tint ?? CLOUD_TINT[phase];

export function skyStrength(phase: SkyPhase) {
  const look = liveLook(phase);
  return {
    stars: look?.starOpacity ?? PHASE_CONFIG[phase].starOpacity,
    birds: look?.birdOpacity ?? PHASE_CONFIG[phase].birdOpacity,
    clouds: look?.cloudOpacity ?? 1,
  };
}

export function skySwatch(key: string) {
  const look = skyLookOf(key);
  const phase = isPhase(key) ? key : "noon";
  return {
    stops: look?.stops ?? PHASE_STOPS[phase],
    scene: look?.scene ?? SKY_SCENES[phase],
  };
}

export const skyLabel = (key: string) =>
  skyLab.colours.custom[key]?.label ?? (isPhase(key) ? THEME_LABELS[key] : key);

const holds = ([start, end]: [number, number], hour: number) =>
  start > end ? hour >= start || hour < end : hour >= start && hour < end;

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export function skyKeyAt(hour: number): string {
  if (skyLab.active) {
    const { looks, custom } = skyLab.colours;
    for (const key of [...Object.keys(custom), ...SKY_PHASES]) {
      const hours = looks[key]?.hours;
      if (hours && holds(hours, hour)) return key;
    }
    return "night";
  }
  for (const phase of SKY_PHASES)
    if (holds(SKY_SCHEDULE[phase], hour)) return phase;
  return "night";
}

export function showSky(key: string) {
  const custom = skyLab.colours.custom[key];
  const phase = custom ? custom.base : isPhase(key) ? key : "night";
  skyLab.showing = custom ? key : null;
  document.documentElement.dataset.skyPhase = phase;
  document.documentElement.dataset.effectiveTheme =
    skyLookOf(key)?.theme ?? effectiveThemeForPhase(phase);
}

export const SKY = 0;

export const skyHistory = createHistory(
  "orakl-sky-lab-history",
  () => JSON.stringify(skyLab.colours),
  (_id, state) => {
    skyLab.colours = JSON.parse(state);
    if (skyLab.showing && !skyLab.colours.custom[skyLab.showing])
      skyLab.showing = null;
  },
);

export function changeSky(label: string, apply: (c: SkyColours) => void) {
  const before = skyHistory.snapshot(SKY);
  apply(skyLab.colours);
  skyHistory.log(SKY, label, before);
}

export function addSkyPhase(from: string, label: string): string {
  const { looks, custom } = skyLab.colours;
  let n = 1;
  while (`custom-${n}` in looks) n++;
  const id = `custom-${n}`;
  const base = custom[from]?.base ?? (isPhase(from) ? from : "noon");
  changeSky(`Added ${label}`, (c) => {
    c.looks[id] = {
      ...(structuredClone($state.snapshot(looks[from])) as SkyLook),
      hours: null,
    };
    c.custom[id] = { label, base, inPicker: false };
  });
  return id;
}

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

const colourOr = (value: unknown, code: string) =>
  typeof value === "string" && HEX_COLOUR.test(value) ? value : code;

const numberOr = (value: unknown, code: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : code;

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  code: T,
) => (allowed.includes(value as T) ? (value as T) : code);

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
function cleanLook(code: SkyLook, saved: Partial<SkyLook>): SkyLook {
  const hours = saved.hours;
  return {
    stops: {
      offsets: code.stops.offsets.map((offset, i) =>
        numberOr(saved.stops?.offsets?.[i], offset, 0, 100),
      ),
      colors: code.stops.colors.map((colour, i) =>
        colourOr(saved.stops?.colors?.[i], colour),
      ),
    },
    tint: [
      colourOr(saved.tint?.[0], code.tint[0]),
      colourOr(saved.tint?.[1], code.tint[1]),
    ],
    theme: oneOf(saved.theme, ["dark", "light"], code.theme),
    logo: oneOf(saved.logo, ["dark", "light"], code.logo),
    logoShape: oneOf(saved.logoShape, ["wordmark", "mark"], code.logoShape),
    starOpacity: numberOr(saved.starOpacity, code.starOpacity, 0, 1),
    birdOpacity: numberOr(saved.birdOpacity, code.birdOpacity, 0, 1),
    cloudOpacity: numberOr(saved.cloudOpacity, code.cloudOpacity, 0, 1),
    hours:
      hours === null
        ? null
        : Array.isArray(hours) && hours.length === 2
          ? [numberOr(hours[0], 0, 0, 24), numberOr(hours[1], 0, 0, 24)]
          : code.hours,
    scene: saved.scene ?? code.scene,
  };
}

export function loadSkyColours(data: Partial<SkyColours>) {
  if (!data.looks) throw new Error("not saved sky looks");
  const base = defaultSkyColours();
  const custom = data.custom ?? {};
  const looks = { ...base.looks };
  for (const [key, look] of Object.entries(data.looks)) {
    const from = isPhase(key) ? key : custom[key]?.base;
    if (!from) continue;
    looks[key] = cleanLook(codeLook(from), look);
    const scene = look.scene as SkyScene | ShortScene | undefined;
    if (scene && !Array.isArray(scene))
      (looks[key] as SkyLook).scene = sceneItems(scene);
  }
  skyLab.colours = { looks, custom };
  if (skyLab.showing && !custom[skyLab.showing]) skyLab.showing = null;
}

export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map(
    (i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255,
  ) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h =
      max === r
        ? ((g - b) / d) % 6
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = light - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return `#${[r, g, b]
    .map((v) =>
      Math.round((v + m) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
