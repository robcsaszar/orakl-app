let wakeLock: WakeLockSentinel | null = null;
let keepActive = false;

export async function requestWakeLock() {
  if (!("wakeLock" in navigator)) return;
  keepActive = true;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {
    // WHY: docs/adr/0041-client-session-state-rules.md
  }
}

export async function releaseWakeLock() {
  keepActive = false;
  await wakeLock?.release();
  wakeLock = null;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && keepActive && !wakeLock) {
      requestWakeLock();
    }
  });
}
