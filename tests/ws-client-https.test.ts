// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://host.example/"}
import { describe, expect, it } from "vitest";
import { buildWsUrl } from "../src/lib/ws-url";

// WHY: docs/adr/0045-test-suite-rules.md
describe("buildWsUrl (https origin)", () => {
  it("builds a wss: url over https", () => {
    expect(buildWsUrl("/api/x")).toBe("wss://host.example/api/x");
  });
});
