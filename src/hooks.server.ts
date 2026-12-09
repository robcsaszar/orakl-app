import "../sentry.server.config";
import {
  ANALYTICS_COOKIE,
  analyticsState,
  DYNAMIC_LOOKUP_STRING,
  FONT_COOKIE,
  parseFont,
  parseSystemPref,
  parseThemeMode,
  renderAnalytics,
  resolveTheme,
  SYSTEM_PREF_COOKIE,
  THEME_COOKIE,
} from "@orakl/shared";
import * as Sentry from "@sentry/sveltekit";
import { handleErrorWithSentry } from "@sentry/sveltekit";
import type { Handle, HandleFetch, ServerInit } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { isForwardedApiPath } from "@/lib/api-forward-paths";
import { maybeGzipJson } from "@/lib/compression";
import { logger, runWithRequestId } from "@/lib/logger";
import { applySecurityHeaders } from "@/lib/security-headers";
import { env } from "$env/dynamic/private";

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export const init: ServerInit = () => {
  if (!env.API_ORIGIN) throw new Error("API_ORIGIN must name the API service");
};

// WHY: docs/adr/0035-access-gates-and-api-runtime.md

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
const UPSTREAM_STRIPPED_HEADERS = [
  "connection",
  "expect",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
const API_FORWARD_TIMEOUT_MS = 60_000;

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
const FLY_REPLAY_HEADER = "fly-replay";

function apiUnavailable(): Response {
  return Response.json(
    { error: "api_unavailable" },
    { status: 503, headers: { "Retry-After": "5" } },
  );
}

const handleApiForward: Handle = async ({ event, resolve }) => {
  const { pathname, search } = event.url;
  if (!isForwardedApiPath(pathname)) return resolve(event);

  const url = new URL(pathname + search, env.API_ORIGIN);
  const headers = new Headers(event.request.headers);
  for (const name of UPSTREAM_STRIPPED_HEADERS) headers.delete(name);
  headers.set("x-forwarded-host", event.url.host);
  headers.set("x-forwarded-proto", event.url.protocol.replace(":", ""));
  // WHY: docs/adr/0035-access-gates-and-api-runtime.md
  headers.set("accept-encoding", "identity");
  const init: RequestInit & { duplex?: "half" } = {
    method: event.request.method,
    headers,
    body: event.request.body,
    redirect: "manual",
    signal: AbortSignal.timeout(
      Number(env.API_FORWARD_TIMEOUT_MS) || API_FORWARD_TIMEOUT_MS,
    ),
  };
  if (event.request.body) init.duplex = "half";
  let upstream: Response;
  try {
    upstream = await fetch(new Request(url, init));
  } catch (err) {
    // WHY: docs/adr/0035-access-gates-and-api-runtime.md
    logger.warn(
      {
        url: pathname,
        reason: err instanceof Error ? err.message : String(err),
      },
      "api unreachable",
    );
    return apiUnavailable();
  }
  // WHY: docs/adr/0035-access-gates-and-api-runtime.md
  if (upstream.headers.has(FLY_REPLAY_HEADER)) {
    await upstream.body?.cancel();
    logger.warn({ url: pathname }, "api answered fly-replay to the web hop");
    return apiUnavailable();
  }
  return maybeGzipJson(upstream, event.request.headers.get("accept-encoding"));
};

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
const FORWARDED_HINT_HEADERS = [
  "sec-gpc",
  "dnt",
  "sec-ch-prefers-color-scheme",
];

export const handleFetch: HandleFetch = ({ event, request, fetch }) => {
  if (new URL(request.url).pathname === "/api/layout") {
    for (const name of FORWARDED_HINT_HEADERS) {
      const value = event.request.headers.get(name);
      if (value) request.headers.set(name, value);
    }
  }
  return fetch(request);
};

const handleLogging: Handle = async ({ event, resolve }) => {
  const requestId = crypto.randomUUID();
  const start = Date.now();
  const { method } = event.request;
  const url = event.url.pathname;

  let response: Response;
  try {
    response = await runWithRequestId(requestId, () => resolve(event));
  } catch (err) {
    logger.error(
      { method, url, status: 500, duration: Date.now() - start, err },
      "request",
    );
    throw err;
  }

  logger.info(
    { method, url, status: response.status, duration: Date.now() - start },
    "request",
  );
  response.headers.set("X-Request-Id", requestId);
  return response;
};

const handleTheme: Handle = async ({ event, resolve }) => {
  const modeCookie = event.cookies.get(THEME_COOKIE);
  const mode = parseThemeMode(modeCookie);

  let sysPref: "dark" | "light" | undefined;
  if (mode === "system") {
    const hint = event.request.headers.get("Sec-CH-Prefers-Color-Scheme");
    sysPref =
      parseSystemPref(hint ?? undefined) ??
      parseSystemPref(event.cookies.get(SYSTEM_PREF_COOKIE));
  }

  const hour = new Date().getHours();
  event.locals.theme = resolveTheme(mode, hour, sysPref);
  event.locals.font = parseFont(event.cookies.get(FONT_COOKIE));
  // WHY: docs/adr/0035-access-gates-and-api-runtime.md
  event.locals.analytics = analyticsState(
    event.request,
    event.cookies.get(ANALYTICS_COOKIE),
  );

  const response = await resolve(event);

  response.headers.set("Accept-CH", "Sec-CH-Prefers-Color-Scheme");
  response.headers.set("Vary", "Sec-CH-Prefers-Color-Scheme");

  return response;
};

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
const handleHtml: Handle = async ({ event, resolve }) => {
  const { mode, effective, phase } = event.locals.theme;
  const font = event.locals.font;
  const analytics = event.locals.analytics;
  return resolve(event, {
    transformPageChunk: ({ html }) =>
      renderAnalytics(
        html.replace(
          /(<html[^>]*?)>/,
          `$1 data-theme-mode="${mode}" data-effective-theme="${effective}" data-sky-phase="${phase ?? "night"}" data-font="${font}" data-dynamic-lookup="${DYNAMIC_LOOKUP_STRING}">`,
        ),
        analytics,
      ),
  });
};

const handleSecurity: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  return applySecurityHeaders(response);
};

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
const handleCompression: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  return maybeGzipJson(response, event.request.headers.get("accept-encoding"));
};

export const handle = sequence(
  handleApiForward,
  handleCompression,
  handleLogging,
  handleTheme,
  handleHtml,
  handleSecurity,
);

export const handleError = handleErrorWithSentry(
  ({ error, status }: { error: unknown; status: number }) => {
    if (status === 404) return { message: "Not found" };
    logger.error({ err: error }, "unhandled server error");
    return {
      message: "Internal server error",
      eventId: Sentry.lastEventId(),
      ...(import.meta.env.DEV && error instanceof Error
        ? { stack: error.stack }
        : {}),
    };
  },
);
