const MAX_ENTRIES = 5;

// WHY: docs/adr/0041-client-session-state-rules.md
export const routeHistory = $state({ paths: [] as string[] });

export function recordRoute(pathname: string): void {
  if (routeHistory.paths.at(-1) === pathname) return;
  routeHistory.paths.push(pathname);
  if (routeHistory.paths.length > MAX_ENTRIES) routeHistory.paths.shift();
}

// WHY: docs/adr/0041-client-session-state-rules.md
export const backTrail = $state({ from: null as string | null });

// WHY: docs/adr/0041-client-session-state-rules.md
export function recordNavigation(nav: {
  type: string;
  from: string | null;
  to: string | null;
}): void {
  if (nav.from !== null && nav.from === nav.to) return;
  backTrail.from =
    nav.type === "link" || nav.type === "goto" || nav.type === "form"
      ? nav.from
      : null;
}
