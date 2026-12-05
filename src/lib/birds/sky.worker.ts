/// <reference lib="webworker" />
import type { ToWorker } from "./driver";
import { WorkerHost } from "./worker-host";

const host = new WorkerHost((m) => self.postMessage(m));
self.onmessage = (e: MessageEvent<ToWorker>) => host.handle(e.data);
