const SECRET_PARAMS = new Set(["token", "t", "sig"]);

const REDACTED = "[redacted]";

export function scrubUrl(url: string): string {
  const start = url.indexOf("?");
  if (start === -1) return url;
  const hash = url.indexOf("#", start);
  const end = hash === -1 ? url.length : hash;
  const query = url
    .slice(start + 1, end)
    .split("&")
    .map((pair) => {
      const eq = pair.indexOf("=");
      return eq !== -1 && SECRET_PARAMS.has(pair.slice(0, eq))
        ? `${pair.slice(0, eq)}=${REDACTED}`
        : pair;
    })
    .join("&");
  return `${url.slice(0, start)}?${query}${url.slice(end)}`;
}

export function scrubSentryEvent<
  T extends { request?: { url?: string; query_string?: unknown } },
>(event: T): T {
  const request = event.request;
  if (request?.url) request.url = scrubUrl(request.url);
  if (typeof request?.query_string === "string")
    request.query_string = scrubUrl(`?${request.query_string}`).slice(1);
  return event;
}

export function scrubSentryBreadcrumb<
  T extends { data?: Record<string, unknown> },
>(breadcrumb: T): T {
  const data = breadcrumb.data;
  if (data)
    for (const key of ["url", "to", "from"]) {
      const value = data[key];
      if (typeof value === "string") data[key] = scrubUrl(value);
    }
  return breadcrumb;
}
