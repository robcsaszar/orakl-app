import type { JourneyState } from "@orakl/shared";
import { requireJourney } from "@/lib/quiz-guard";
import type { PageLoad } from "./$types";

export const _journey: JourneyState[] = ["lobby"];

export const load: PageLoad = async ({ fetch }) => {
  await requireJourney(fetch, _journey);
  return {};
};
