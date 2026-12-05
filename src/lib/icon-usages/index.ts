// WHY: docs/adr/0038-media-and-theming-rules.md
import type { RoleName } from "../icon-roles";
import { ADMIN_USAGES } from "./admin";
import { APP_USAGES } from "./app";
import { GAME_USAGES } from "./game";
import { LAYOUT_USAGES } from "./layout";
import { SKY_USAGES } from "./sky";
import type { IconUsageMeta } from "./types";
import { UI_USAGES } from "./ui";

export type { IconUsageMeta } from "./types";

// WHY: docs/adr/0038-media-and-theming-rules.md
export const ICON_USAGES = {
  ...ADMIN_USAGES,
  ...APP_USAGES,
  ...GAME_USAGES,
  ...LAYOUT_USAGES,
  ...SKY_USAGES,
  ...UI_USAGES,
} as const satisfies Record<string, IconUsageMeta>;

export type IconUsage = keyof typeof ICON_USAGES;

export const usageKey = (role: string, usage: string) => `${role}@${usage}`;

export function parseUsageKey(
  key: string,
): { role: RoleName; usage: IconUsage } | null {
  const at = key.indexOf("@");
  if (at < 0) return null;
  const role = key.slice(0, at);
  const usage = key.slice(at + 1);
  if (!Object.hasOwn(ICON_USAGES, usage)) return null;
  const roles = ICON_USAGES[usage as IconUsage].roles;
  if (roles === "any" || !(roles as readonly string[]).includes(role))
    return null;
  return { role: role as RoleName, usage: usage as IconUsage };
}

export const usagesOf = (role: string): IconUsage[] =>
  (Object.keys(ICON_USAGES) as IconUsage[]).filter((usage) => {
    const roles = ICON_USAGES[usage].roles;
    return roles !== "any" && (roles as readonly string[]).includes(role);
  });
