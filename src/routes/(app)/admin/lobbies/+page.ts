import { AdminLobbiesPageSchema } from "@orakl/protocol";
import type { DbAvatar } from "@orakl/shared";
import { pageData } from "@/lib/page-data";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, depends }) => {
  depends("app:admin-lobbies");
  // WHY: docs/adr/0044-route-and-page-rules.md
  const [page, avatars] = await Promise.all([
    fetch("/api/pages/admin/lobbies").then((res) =>
      pageData(res, AdminLobbiesPageSchema),
    ),
    fetch("/api/avatars")
      .then((res) => (res.ok ? (res.json() as Promise<DbAvatar[]>) : []))
      .catch((): DbAvatar[] => []),
  ]);
  return { ...page, avatars };
};
