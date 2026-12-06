import type { RoleName } from "../icon-roles";

export type IconUsageMeta = {
  where: string;
  roles: readonly RoleName[] | "any";
};
