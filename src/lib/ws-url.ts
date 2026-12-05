// WHY: docs/adr/0036-wire-protocol-rules.md
export function buildWsUrl(
  path: string,
  query?: Record<string, string>,
): string {
  if (typeof window === "undefined") return "";
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const base = `${proto}//${window.location.host}${path}`;
  if (!query) return base;
  const qs = Object.entries(query)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `${base}?${qs}`;
}
