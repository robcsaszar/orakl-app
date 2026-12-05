// WHY: docs/adr/0037-game-and-question-rules.md
export type SoloPhase = "setup" | "playing" | "result";

const SOLO_ROUTES: Record<SoloPhase, string> = {
  setup: "/solo/setup",
  playing: "/solo/play",
  result: "/solo/results",
};

export function routeForSoloPhase(phase: SoloPhase): string {
  return SOLO_ROUTES[phase];
}

// WHY: docs/adr/0037-game-and-question-rules.md
export function isSoloPhaseRoute(pathname: string): boolean {
  return (Object.values(SOLO_ROUTES) as string[]).includes(pathname);
}
