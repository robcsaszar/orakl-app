// WHY: docs/adr/0041-client-session-state-rules.md
const pending = new Set<HTMLImageElement>();

export function preloadImage(url: string | undefined): void {
  if (!url || typeof Image === "undefined") return;
  const img = new Image();
  const done = () => pending.delete(img);
  img.onload = done;
  img.onerror = done;
  pending.add(img);
  img.src = url;
}
