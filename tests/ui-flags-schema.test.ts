import { LayoutPageSchema } from "@orakl/protocol";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { UI_FLAGS } from "../src/lib/page-config.js";

// WHY: docs/adr/0045-test-suite-rules.md
describe("LayoutPageSchema uiFlags", () => {
  it("keeps every flag the client asks the layout to resolve", () => {
    const sent = Object.fromEntries(UI_FLAGS.map((f) => [f, true]));
    const decoded = Schema.decodeUnknownSync(LayoutPageSchema.fields.uiFlags)(
      sent,
    );
    expect(Object.keys(decoded).sort()).toEqual([...UI_FLAGS].sort());
  });
});
