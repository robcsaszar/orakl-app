import { hasRole } from "@orakl/shared";

import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ parent }) => {
  const { user } = await parent();
  return {
    isAdmin: user.role === "admin",
    // WHY: docs/adr/0044-route-and-page-rules.md
    isCurator: hasRole(user.role, "curator") || user.lobbyRole === "curator",
  };
};
