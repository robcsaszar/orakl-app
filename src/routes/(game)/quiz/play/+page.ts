import type { JourneyState } from "@orakl/shared";
import { requireJourney } from "@/lib/quiz-guard";
import type { PageLoad } from "./$types";

export const _journey: JourneyState[] = ["playing"];

export const load: PageLoad = async ({ fetch, parent }) => {
  await requireJourney(fetch, _journey);
  // WHY: docs/adr/0044-route-and-page-rules.md
  const { stateMessages } = await parent();
  return { stateMessages };
};
