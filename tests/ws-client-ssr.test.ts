// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildWsUrl } from "../src/lib/ws-url";

// WHY: docs/adr/0045-test-suite-rules.md
describe("buildWsUrl (SSR)", () => {
  it("returns '' with no window", () => {
    expect(buildWsUrl("/api/x")).toBe("");
  });
});
