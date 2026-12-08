import { describe, expect, it } from "vitest";
import { buildWsUrl } from "../src/lib/ws-url";

// WHY: docs/adr/0045-test-suite-rules.md
describe("buildWsUrl", () => {
  it("builds a ws: url over http, using the jsdom default (http) origin", () => {
    expect(buildWsUrl("/api/x")).toBe(`ws://${window.location.host}/api/x`);
  });

  it("appends a query string when given", () => {
    expect(buildWsUrl("/api/x", { code: "ab12" })).toBe(
      `ws://${window.location.host}/api/x?code=ab12`,
    );
  });

  it("percent-encodes query values", () => {
    expect(buildWsUrl("/api/x", { code: "a b&c" })).toBe(
      `ws://${window.location.host}/api/x?code=a%20b%26c`,
    );
  });
});
