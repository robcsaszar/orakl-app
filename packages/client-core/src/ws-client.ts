interface WsSocketLike {
  readyState: number;
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onclose: ((event?: { code?: number; reason?: string }) => void) | null;
}

interface WsSocketConstructor {
  new (url: string): WsSocketLike;
  readonly CONNECTING: number;
  readonly OPEN: number;
  readonly CLOSING: number;
  readonly CLOSED: number;
}

declare const WebSocket: WsSocketConstructor | undefined;

export interface WsMessage {
  type: string;
  [key: string]: unknown;
}

export type WsStatus =
  | "idle"
  | "connecting"
  | "open"
  | "reconnecting"
  | "closed";

export interface WsClientOptions<Out extends { type: string } = WsMessage> {
  onMessage: (message: WsMessage) => void;
  onOpen?: (send: (message: Out) => void) => void;
  onClose?: (info: { intentional: boolean }) => void;
  onError?: (error: unknown) => void;
  onStatus?: (status: WsStatus) => void;
  autoReconnect?: boolean;
  reopenDelays?: number[];
  onFatal?: (info: { code: number; reason: string }) => void;
  // WHY: docs/adr/0036-wire-protocol-rules.md
  fatalCloseCodes?: number[];
  maxReopenAttempts?: number;
  // WHY: docs/adr/0036-wire-protocol-rules.md
  idleTimeoutMs?: number;
  // WHY: docs/adr/0036-wire-protocol-rules.md
  staleAfterMs?: number;
}

const DEFAULT_REOPEN_DELAYS = [1000, 2000, 5000, 10000, 30000];

export class WsClient<Out extends { type: string } = WsMessage> {
  private resolveUrl: () => string;
  private ws: WsSocketLike | null = null;
  private reopenDelays: number[];
  private reopenCount = 0;
  private reopenTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionallyClosed = false;
  private _status: WsStatus = "idle";
  private fatalCloseCodes: number[];
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFrameAt = 0;

  private options: WsClientOptions<Out>;

  constructor(url: string | (() => string), options: WsClientOptions<Out>) {
    this.options = options;
    this.resolveUrl = typeof url === "function" ? url : () => url;
    this.reopenDelays = options.reopenDelays ?? DEFAULT_REOPEN_DELAYS;
    this.fatalCloseCodes = options.fatalCloseCodes ?? [1008];
  }

  private setStatus(status: WsStatus): void {
    if (this._status === status) return;
    this._status = status;
    this.options.onStatus?.(status);
  }

  get status(): WsStatus {
    return this._status;
  }

  isConnected(): boolean {
    return (
      typeof WebSocket !== "undefined" && this.ws?.readyState === WebSocket.OPEN
    );
  }

  send(message: Out): void {
    if (
      typeof WebSocket !== "undefined" &&
      this.ws?.readyState === WebSocket.OPEN
    ) {
      this.ws.send(JSON.stringify(message));
    }
  }

  connect(): void {
    if (typeof WebSocket === "undefined") return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.CONNECTING ||
        this.ws.readyState === WebSocket.OPEN)
    ) {
      return;
    }
    if (this.reopenTimer) {
      clearTimeout(this.reopenTimer);
      this.reopenTimer = null;
    }
    this.intentionallyClosed = false;

    const url = this.resolveUrl();
    if (!url) return;

    this.setStatus(this._status === "closed" ? "reconnecting" : "connecting");

    let socket: WsSocketLike;
    try {
      socket = new WebSocket(url);
    } catch {
      this.setStatus("closed");
      this.options.onError?.({ type: "error" });
      this.scheduleReopen();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.reopenCount = 0;
      this.lastFrameAt = Date.now();
      this.armIdleTimer(socket);
      this.setStatus("open");
      this.options.onOpen?.((m) => this.send(m));
    };

    socket.onmessage = (event: { data: unknown }) => {
      this.lastFrameAt = Date.now();
      this.armIdleTimer(socket);
      let parsed: WsMessage;
      try {
        parsed = JSON.parse(event.data as string) as WsMessage;
      } catch {
        return;
      }
      this.options.onMessage(parsed);
    };

    socket.onerror = (error: unknown) => {
      this.options.onError?.(error);
    };

    socket.onclose = (event?: { code?: number; reason?: string }) => {
      this.clearIdleTimer();
      this.ws = null;
      const intentional = this.intentionallyClosed;
      this.setStatus("closed");
      this.options.onClose?.({ intentional });
      if (intentional) return;
      const code = event?.code ?? 0;
      // WHY: docs/adr/0036-wire-protocol-rules.md
      if (this.options.autoReconnect && this.fatalCloseCodes.includes(code)) {
        this.options.onFatal?.({ code, reason: event?.reason ?? "" });
        return;
      }
      this.scheduleReopen();
    };
  }

  reconnectNow(): void {
    if (this.intentionallyClosed) return;
    if (this._status === "open") {
      const ms = this.options.staleAfterMs;
      if (ms === undefined || !this.ws) return;
      if (Date.now() - this.lastFrameAt <= ms) return;
      this.dropSocket(this.ws);
      this.scheduleReopen(true);
      return;
    }
    if (this._status !== "reconnecting" && this._status !== "closed") return;
    if (this.reopenTimer) {
      clearTimeout(this.reopenTimer);
      this.reopenTimer = null;
    }
    this.connect();
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    this.clearIdleTimer();
    if (this.reopenTimer) {
      clearTimeout(this.reopenTimer);
      this.reopenTimer = null;
    }
    const socket = this.ws;
    this.ws = null;
    if (socket) socket.close();
    this.setStatus("closed");
  }

  private scheduleReopen(immediate = false): void {
    if (!this.options.autoReconnect) return;
    if (this.intentionallyClosed) return;
    if (
      this.options.maxReopenAttempts !== undefined &&
      this.reopenCount >= this.options.maxReopenAttempts
    ) {
      this.options.onFatal?.({ code: 0, reason: "max reconnect attempts" });
      return;
    }
    const delay =
      this.reopenDelays[
        Math.min(this.reopenCount, this.reopenDelays.length - 1)
      ];
    this.reopenCount++;
    this.setStatus("reconnecting");
    if (immediate) {
      this.connect();
      return;
    }
    this.reopenTimer = setTimeout(() => {
      this.reopenTimer = null;
      if (!this.intentionallyClosed) this.connect();
    }, delay);
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private armIdleTimer(socket: WsSocketLike): void {
    const ms = this.options.idleTimeoutMs;
    if (ms === undefined) return;
    this.clearIdleTimer();
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (this.ws !== socket) return;
      this.dropSocket(socket);
      this.scheduleReopen();
    }, ms);
  }

  private dropSocket(socket: WsSocketLike): void {
    // WHY: docs/adr/0036-wire-protocol-rules.md
    this.clearIdleTimer();
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    this.ws = null;
    socket.close();
    this.setStatus("closed");
    this.options.onClose?.({ intentional: false });
  }
}
