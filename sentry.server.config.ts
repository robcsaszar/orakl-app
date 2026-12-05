import * as Sentry from "@sentry/sveltekit";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "./src/lib/scrub-url";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0,
  // Reset, display and media URLs carry a credential in the query string.
  beforeSend: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryBreadcrumb,
});
