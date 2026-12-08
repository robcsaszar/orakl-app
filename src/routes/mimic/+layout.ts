import { hasPower } from "@orakl/shared";
import { error } from "@sveltejs/kit";

import { dev } from "$app/environment";
import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ parent }) => {
  const { user } = await parent();
  // WHY: docs/adr/0044-route-and-page-rules.md
  if (!dev && !hasPower(user, "can-access-mimic")) error(404, "Not found");
  return {};
};
