import type { IconUsageMeta } from "./types";

export const ADMIN_USAGES = {
  "admin.icon-preview": {
    where: "Icon admin, previews of the role being edited",
    roles: "any",
  },
} as const satisfies Record<`admin.${string}`, IconUsageMeta>;
