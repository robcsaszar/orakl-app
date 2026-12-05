// WHY: docs/adr/0035-access-gates-and-api-runtime.md

import type { PlayerJourney } from "@orakl/protocol";
import { QuizJourneyPageSchema } from "@orakl/protocol";
import type { JourneyState } from "@orakl/shared";
import { error, redirect } from "@sveltejs/kit";
import { Either, Schema } from "effect";
import { failLoad, fetchWithRetry } from "./page-data";

export async function requireJourney(
  fetch: typeof globalThis.fetch,
  allowed: readonly JourneyState[],
  codeHint?: string,
): Promise<PlayerJourney> {
  const query = new URLSearchParams(codeHint ? { code: codeHint } : {});
  const qs = query.toString();
  const res = await fetchWithRetry(
    fetch,
    `/api/quiz/journey${qs ? `?${qs}` : ""}`,
  );
  if (!res.ok) failLoad(res.status);
  const decoded = Schema.decodeUnknownEither(QuizJourneyPageSchema)(
    await res.json(),
  );
  if (Either.isLeft(decoded)) error(502, "Malformed response");
  const journey = decoded.right;
  if (!allowed.includes(journey.state)) {
    // WHY: docs/adr/0035-access-gates-and-api-runtime.md
    if (journey.miss === "lobby_lost") {
      error(503, "Lobby unavailable — reload to retry");
    }
    // WHY: docs/adr/0035-access-gates-and-api-runtime.md
    const keepCode =
      codeHint && (journey.state === "setup" || journey.state === "pending");
    if (keepCode)
      redirect(303, `${journey.route}?code=${encodeURIComponent(codeHint)}`);
    if (journey.lobbyGone && journey.route === "/join")
      redirect(303, journey.savedResults ? "/quiz/results" : "/join?ended=1");
    redirect(303, journey.route);
  }
  return journey;
}
