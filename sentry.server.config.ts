import * as Sentry from "@sentry/sveltekit";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "./src/lib/scrub-url";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0,
  // WHY: docs/adr/0046-build-script-and-tooling-rules.md
  beforeSend: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryBreadcrumb,
});
