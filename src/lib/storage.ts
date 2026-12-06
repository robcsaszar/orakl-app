export type StorageKey =
  | "orakl-nickname"
  | "orakl-avatar"
  | "orakl-emotes"
  | "orakl-player-id"
  | "orakl-lobby-code"
  | "orakl-cast-id"
  | "orakl-quiz-config"
  | "orakl-role"
  | "orakl-notice-seen"
  | "orakl-toolbox-rail"
  | "orakl-device-id"
  | "orakl-table-layout"
  | "solo:state";

const PERSISTENT_KEYS: Set<StorageKey> = new Set([
  "orakl-nickname",
  "orakl-avatar",
  "orakl-emotes",
  "orakl-role",
  "orakl-notice-seen",
  "orakl-device-id",
  "orakl-table-layout",
]);

const SESSION_KEYS: Set<StorageKey> = new Set([
  "orakl-player-id",
  "orakl-lobby-code",
  "orakl-cast-id",
  "orakl-quiz-config",
  "orakl-toolbox-rail",
  "solo:state",
]);

export function getStorageItem(key: StorageKey): string | null {
  try {
    if (PERSISTENT_KEYS.has(key)) {
      return localStorage.getItem(key);
    }
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setStorageItem(key: StorageKey, value: string): void {
  try {
    if (PERSISTENT_KEYS.has(key)) {
      localStorage.setItem(key, value);
    } else {
      sessionStorage.setItem(key, value);
    }
  } catch {}
}

export function removeStorageItem(key: StorageKey): void {
  try {
    if (PERSISTENT_KEYS.has(key)) {
      localStorage.removeItem(key);
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {}
}

export function clearAllStorage(): void {
  try {
    [...PERSISTENT_KEYS, ...SESSION_KEYS].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  } catch {}
}

export const storage = {
  getNickname: (def?: string) =>
    getStorageItem("orakl-nickname") ?? def ?? null,
  setNickname: (value: string) => setStorageItem("orakl-nickname", value),
  removeNickname: () => removeStorageItem("orakl-nickname"),

  getAvatar: (def?: string) => getStorageItem("orakl-avatar") ?? def ?? null,
  setAvatar: (value: string) => setStorageItem("orakl-avatar", value),
  removeAvatar: () => removeStorageItem("orakl-avatar"),

  getEmotes: (): string[] => {
    try {
      const parsed: unknown = JSON.parse(
        getStorageItem("orakl-emotes") ?? "[]",
      );
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  },
  setEmotes: (ids: readonly string[]) =>
    setStorageItem("orakl-emotes", JSON.stringify(ids)),
  removeEmotes: () => removeStorageItem("orakl-emotes"),

  getPlayerId: (def?: string) =>
    getStorageItem("orakl-player-id") ?? def ?? null,
  setPlayerId: (value: string) => setStorageItem("orakl-player-id", value),
  removePlayerId: () => removeStorageItem("orakl-player-id"),

  getLobbyCode: (def?: string) =>
    getStorageItem("orakl-lobby-code") ?? def ?? null,
  setLobbyCode: (value: string) => setStorageItem("orakl-lobby-code", value),
  removeLobbyCode: () => removeStorageItem("orakl-lobby-code"),

  getCastId: (def?: string) => getStorageItem("orakl-cast-id") ?? def ?? null,
  setCastId: (value: string) => setStorageItem("orakl-cast-id", value),
  removeCastId: () => removeStorageItem("orakl-cast-id"),

  getQuizConfig: (def?: string) =>
    getStorageItem("orakl-quiz-config") ?? def ?? null,
  setQuizConfig: (value: string) => setStorageItem("orakl-quiz-config", value),
  removeQuizConfig: () => removeStorageItem("orakl-quiz-config"),

  getSoloState: (def?: string) => getStorageItem("solo:state") ?? def ?? null,
  setSoloState: (value: string) => setStorageItem("solo:state", value),
  removeSoloState: () => removeStorageItem("solo:state"),

  getDeviceId: (def?: string) =>
    getStorageItem("orakl-device-id") ?? def ?? null,
  setDeviceId: (value: string) => setStorageItem("orakl-device-id", value),

  getRole: (): "player" | "observer" | null => {
    const raw = getStorageItem("orakl-role");
    if (raw === "hero") return "player";
    if (raw === "player" || raw === "observer") return raw;
    return null;
  },
  setRole: (value: string) => setStorageItem("orakl-role", value),
};
