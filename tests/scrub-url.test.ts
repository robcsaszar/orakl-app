// @vitest-environment node
import pino from "pino";
import { describe, expect, it } from "vitest";
import { LOG_REDACT_PATHS } from "../src/lib/logger.js";
import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubUrl,
} from "../src/lib/scrub-url.js";

describe("scrubUrl", () => {
  it("replaces credential values and keeps everything else", () => {
    expect(
      scrubUrl("https://x.test/reset-password?token=abc123&next=1#top"),
    ).toBe("https://x.test/reset-password?token=[redacted]&next=1#top");
    expect(scrubUrl("/curator/display?t=secret")).toBe(
      "/curator/display?t=[redacted]",
    );
    expect(scrubUrl("/media/k.webp?exp=9&sig=deadbeef")).toBe(
      "/media/k.webp?exp=9&sig=[redacted]",
    );
  });

  it("leaves a URL with no credential parameter as it is", () => {
    for (const url of ["/quiz?code=happy-fox", "/profile", "/a?target=1"])
      expect(scrubUrl(url)).toBe(url);
  });
});

describe("Sentry scrubbers", () => {
  it("scrub the request URL and query string of an event", () => {
    const event = scrubSentryEvent({
      request: {
        url: "https://x.test/reset-password?token=abc",
        query_string: "token=abc",
      },
    });
    expect(JSON.stringify(event)).not.toContain("abc");
  });

  it("scrub navigation and fetch breadcrumbs", () => {
    const crumb = scrubSentryBreadcrumb({
      data: {
        from: "/login",
        to: "/reset-password?token=abc",
        url: "/api/pages/auth/reset-password?token=abc",
      },
    });
    expect(JSON.stringify(crumb)).not.toContain("abc");
    expect(crumb.data.from).toBe("/login");
  });
});

describe("log redaction", () => {
  it("writes no token, password, email or auth header value", () => {
    const lines: string[] = [];
    const log = pino(
      { redact: { paths: LOG_REDACT_PATHS, censor: "[redacted]" } },
      { write: (line: string) => lines.push(line) },
    );
    log.error(
      {
        email: "victim@example.com",
        err: {
          message: "send failed",
          token: "tok-secret",
          config: { headers: { authorization: "Bearer key-secret" } },
        },
        req: { headers: { cookie: "game_token=cookie-secret" } },
        body: { password: "pw-secret" },
      },
      "boom",
    );
    const out = lines.join("");
    for (const secret of [
      "victim@example.com",
      "tok-secret",
      "key-secret",
      "cookie-secret",
      "pw-secret",
    ])
      expect(out).not.toContain(secret);
    expect(out).toContain("send failed");
  });
});
