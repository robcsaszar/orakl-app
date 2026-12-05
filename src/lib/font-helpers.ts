import type { FontPreference } from "@orakl/shared";

export async function applyFont(font: FontPreference) {
  document.documentElement.dataset.font = font;
  try {
    await fetch("/api/font", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ font }),
    });
  } catch {
    // WHY: docs/adr/0041-client-session-state-rules.md
  }
}
