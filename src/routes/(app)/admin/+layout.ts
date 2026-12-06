import { redirect } from "@sveltejs/kit";
import type { LayoutLoad } from "./$types";

// WHY: docs/adr/0044-route-and-page-rules.md
export const load: LayoutLoad = async ({ parent }) => {
  const { user } = await parent();
  if (user.role !== "admin") redirect(303, "/");
};
