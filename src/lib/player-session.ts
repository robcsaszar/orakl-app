// WHY: docs/adr/0041-client-session-state-rules.md
import { WsClient, type WsMessage, type WsStatus } from "@orakl/client-core";
import type { ClientMessage } from "@orakl/protocol";
import { releaseWakeLock as defaultReleaseWakeLock } from "./wakeLock.js";
import { buildWsUrl } from "./ws-url.js";

export type { WsStatus };
export type GameMessage = WsMessage;

export interface PlayerSessionCallbacks {
  onMessage: (msg: GameMessage) => void;
  onStatus?: (status: WsStatus) => void;
  // WHY: docs/adr/0041-client-session-state-rules.md
  onFatal?: (info: { code: number; reason: string }) => void;
}

export interface PlayerSessionDeps {
  getAuthToken?: () => string | null;
  releaseWakeLock?: () => Promise<void>;
  createClient?: (
    url: string,
    opts: ConstructorParameters<typeof WsClient<ClientMessage>>[1],
  ) => WsClient<ClientMessage>;
  url?: string;
  // WHY: docs/adr/0041-client-session-state-rules.md
  lobbyCode?: () => string | null;
}

export interface PlayerSession {
  connect(): void;
  send(msg: ClientMessage): void;
  isConnected(): boolean;
  reconnectNow(): void;
  destroy(): void;
}

// WHY: docs/adr/0041-client-session-state-rules.md
const IDLE_TIMEOUT_MS = 65_000;

// WHY: docs/adr/0041-client-session-state-rules.md
export const STALE_SOCKET_MS = 35_000;

export const GAME_SOCKET_MAX_REOPEN = 40;

// WHY: docs/adr/0041-client-session-state-rules.md
function buildGameWsUrl(lobbyCode: string | null, tokenAuth: boolean): string {
  const query: Record<string, string> = {};
  if (lobbyCode) query.code = lobbyCode;
  if (tokenAuth) query.auth = "token";
  return buildWsUrl(
    "/api/game/ws",
    Object.keys(query).length ? query : undefined,
  );
}

export function createPlayerSession(
  callbacks: PlayerSessionCallbacks,
  deps?: PlayerSessionDeps,
): PlayerSession {
  const releaseWakeLockFn = deps?.releaseWakeLock ?? defaultReleaseWakeLock;
  const getAuthToken = deps?.getAuthToken ?? (() => null);
  let client: WsClient<ClientMessage> | null = null;
  let refreshedToken: string | null = null;

  function makeClient(): WsClient<ClientMessage> {
    const url =
      deps?.url ??
      buildGameWsUrl(
        deps?.lobbyCode?.() ?? null,
        deps?.getAuthToken !== undefined,
      );
    const opts = {
      onMessage: (m: WsMessage) => {
        // WHY: docs/adr/0041-client-session-state-rules.md
        if (m.type === "game:ping") {
          client?.send({ type: "pong" });
          return;
        }
        if (m.type === "session:token" && typeof m.token === "string")
          refreshedToken = m.token;
        callbacks.onMessage(m);
      },
      onOpen: (send: (m: ClientMessage) => void) => {
        // WHY: docs/adr/0041-client-session-state-rules.md
        const token = refreshedToken ?? getAuthToken();
        if (token) send({ type: "auth", token });
      },
      onStatus: (s: WsStatus) => callbacks.onStatus?.(s),
      onError: () => {
        void releaseWakeLockFn();
      },
      onFatal: (info: { code: number; reason: string }) =>
        callbacks.onFatal?.(info),
      autoReconnect: true,
      maxReopenAttempts: GAME_SOCKET_MAX_REOPEN,
      idleTimeoutMs: IDLE_TIMEOUT_MS,
      staleAfterMs: STALE_SOCKET_MS,
    };
    return deps?.createClient
      ? deps.createClient(url, opts)
      : new WsClient<ClientMessage>(url, opts);
  }

  return {
    connect() {
      if (!client) client = makeClient();
      client.connect();
    },
    send(msg: ClientMessage) {
      client?.send(msg);
    },
    isConnected() {
      return client?.isConnected() ?? false;
    },
    reconnectNow() {
      client?.reconnectNow();
    },
    destroy() {
      client?.disconnect();
      client = null;
    },
  };
}
