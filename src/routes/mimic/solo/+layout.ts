import { FIXTURE_TOPICS_JSON } from "@/lib/mock/fixtures.js";
import type { LayoutLoad } from "./$types";

// WHY: docs/adr/0044-route-and-page-rules.md
export const load: LayoutLoad = ({ url }) => {
  const isGuest = url.searchParams.get("guest") === "1";
  return {
    nickname: url.searchParams.get("nickname") ?? "Dev Player",
    isGuest,
    isLoggedIn: !isGuest,
    userId: isGuest ? "anon" : "mimic-user",
    profileAvatarSrc: "",
    categoryDataJson: FIXTURE_TOPICS_JSON,
    seasonDataJson: "[]",
  };
};
