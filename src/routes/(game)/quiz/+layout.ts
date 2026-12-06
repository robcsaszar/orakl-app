import { QuizContextPageSchema } from "@orakl/protocol";
import { error } from "@sveltejs/kit";
import { Either, Schema } from "effect";
import { failLoad, fetchWithRetry } from "@/lib/page-data";
import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ fetch, url, untrack }) => {
  // WHY: docs/adr/0044-route-and-page-rules.md
  const code =
    untrack(() => url.searchParams.get("code"))
      ?.trim()
      .toLowerCase() || undefined;
  const query = new URLSearchParams(code ? { code } : {});
  const qs = query.toString();
  const res = await fetchWithRetry(
    fetch,
    `/api/quiz/context${qs ? `?${qs}` : ""}`,
  );
  if (!res.ok) failLoad(res.status);
  const decoded = Schema.decodeUnknownEither(QuizContextPageSchema)(
    await res.json(),
  );
  if (Either.isLeft(decoded)) error(502, "Malformed response");
  return decoded.right;
};
