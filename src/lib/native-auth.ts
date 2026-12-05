// WHY: docs/adr/0033-auth-and-session-rules.md

export const NATIVE_TOKEN_KEY = "orakl_auth_token";

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
}

export function isNativePlatform(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}

// WHY: docs/adr/0033-auth-and-session-rules.md
export function getNativeAuthToken(): string | null {
  if (!isNativePlatform()) return null;
  try {
    return window.localStorage.getItem(NATIVE_TOKEN_KEY);
  } catch {
    return null;
  }
}
