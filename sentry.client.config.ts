import * as Sentry from "@sentry/sveltekit";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "./src/lib/scrub-url";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  tracesSampleRate: 0,
  // Reset, display and media URLs carry a credential in the query string.
  beforeSend: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryBreadcrumb,
});
