import { LayoutPageSchema } from "@orakl/protocol";
import { error } from "@sveltejs/kit";
import { Either, Schema } from "effect";
import { UI_FLAGS } from "@/lib/page-config";
import { failLoad } from "@/lib/page-data";
import type { LayoutLoad } from "./$types";

// WHY: docs/adr/0044-route-and-page-rules.md
export const load: LayoutLoad = async ({ fetch }) => {
  const flags = new URLSearchParams({ flags: UI_FLAGS.join(",") });
  const res = await fetch(`/api/layout?${flags}`);
  if (!res.ok) failLoad(res.status);
  const decoded = Schema.decodeUnknownEither(LayoutPageSchema)(
    await res.json(),
  );
  if (Either.isLeft(decoded)) error(502, "Malformed response");
  return decoded.right;
};
