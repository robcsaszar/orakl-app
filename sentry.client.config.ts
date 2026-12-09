import * as Sentry from "@sentry/sveltekit";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "./src/lib/scrub-url";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  tracesSampleRate: 0,
  // WHY: docs/adr/0046-build-script-and-tooling-rules.md
  beforeSend: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryBreadcrumb,
});
