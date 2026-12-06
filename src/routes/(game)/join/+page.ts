import { hasRole } from "@orakl/shared";
import { requireJourney } from "@/lib/quiz-guard";

import type { PageLoad } from "./$types";

// WHY: docs/adr/0044-route-and-page-rules.md
export const load: PageLoad = async ({ fetch, parent, url }) => {
  await requireJourney(
    fetch,
    ["code-entry"],
    url.searchParams.get("code") ?? undefined,
  );

  // WHY: docs/adr/0044-route-and-page-rules.md
  const { user } = await parent();
  const isLoggedIn = hasRole(user.role, "member");
  return {
    isLoggedIn,
    profileAvatarId: isLoggedIn ? (user.avatar ?? "") : "",
    // WHY: docs/adr/0044-route-and-page-rules.md
    lobbyEnded: url.searchParams.has("ended"),
  };
};
