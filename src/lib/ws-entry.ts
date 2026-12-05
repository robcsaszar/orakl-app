import type { Server } from "node:http";
import type { Duplex } from "node:stream";
import { proxyUpgrade } from "./ws-proxy.js";

// WHY: docs/adr/0036-wire-protocol-rules.md
export const PROXIED_WS_PATHS: ReadonlySet<string> = new Set([
  "/api/solo/ws",
  "/api/game/ws",
]);

// WHY: docs/adr/0036-wire-protocol-rules.md
export function attachWsEntry(
  httpServer: Server,
  apiOrigin: string,
  dropOthers = true,
): void {
  const target = new URL(apiOrigin);
  httpServer.on("upgrade", (req, socket, head) => {
    const path = (req.url ?? "").split("?")[0];
    if (!PROXIED_WS_PATHS.has(path)) {
      if (dropOthers) socket.destroy();
      return;
    }
    proxyUpgrade(req, socket as Duplex, head, target);
  });
}
