// WHY: docs/adr/0046-build-script-and-tooling-rules.md
import { createServer } from "node:http";
import { handler } from "./build/handler.js";
import { attachWsEntry } from "./build/solo-ws.mjs";

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";

const server = createServer((req, res) => {
  handler(req, res, () => {
    res.statusCode = 404;
    res.end("Not found");
  });
});

const apiOrigin = process.env.API_ORIGIN;
if (!apiOrigin) throw new Error("API_ORIGIN must name the API service");
attachWsEntry(server, apiOrigin);

server.listen(port, host, () => {
  console.log(`[server] listening on http://${host}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    // WHY: docs/adr/0046-build-script-and-tooling-rules.md
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}
