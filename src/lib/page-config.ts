import type { FeatureFlagName, UserPower, UserRole } from "@orakl/shared";
import { hasPower, hasRole } from "@orakl/shared";
import type { HeaderActionKey } from "./header-action-state.svelte.js";
import type { RoleName } from "./icons.js";
import type { UseCaseId } from "./legal/ledger.js";

export type LinkEntry =
  | {
      type: "link";
      label: string;
      href: string;
      showWhen?: UserRole;
      showWhenPower?: UserPower;
      showWhenFlag?: FeatureFlagName;
      hideWhen?: UserRole;
      showWhenPhase?: string | string[];
      icon?: RoleName;
    }
  | { type: "logout"; showWhen?: UserRole }
  | {
      type: "action";
      label: string;
      action: HeaderActionKey;
      showWhen?: UserRole;
      hideWhen?: UserRole;
      showWhenPhase?: string | string[];
    }
  | {
      type: "cast";
      showWhen?: UserRole;
      showWhenPhase?: string | string[];
    };

export type HeaderConfig = {
  hidden?: boolean;
  showWordmark: boolean;
  href?: string;
  back?: string;
  leftLinks?: LinkEntry[];
  rightLinks?: LinkEntry[];
  rightBadge?: { icon: RoleName; label?: string };
};

export type FooterConfig = {
  showNav: boolean;
  useCases?: UseCaseId[];
};

export type PageConfig = {
  header: HeaderConfig;
  footer: FooterConfig;
};

export function shouldShow(
  showWhen: UserRole | undefined,
  hideWhen: UserRole | undefined,
  user: { role: UserRole; powers?: UserPower[] },
  showWhenPower?: UserPower,
): boolean {
  if (hideWhen !== undefined && hasRole(user.role, hideWhen)) return false;
  // WHY: docs/adr/0035-access-gates-and-api-runtime.md
  if (
    showWhenPower !== undefined &&
    !hasPower({ powers: user.powers ?? [] }, showWhenPower)
  )
    return false;
  if (showWhen === undefined) return true;
  if (showWhen === "anonymous") return user.role === "anonymous";
  return hasRole(user.role, showWhen);
}

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export function shouldShowFlag(
  showWhenFlag: FeatureFlagName | undefined,
  flags: Partial<Record<FeatureFlagName, boolean>>,
): boolean {
  if (showWhenFlag === undefined) return true;
  return flags[showWhenFlag] === true;
}

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export function shouldShowPhase(
  showWhenPhase: string | string[] | undefined,
  currentPhase: string | null,
): boolean {
  if (showWhenPhase === undefined) return true;
  if (currentPhase === null) return false;
  return Array.isArray(showWhenPhase)
    ? showWhenPhase.includes(currentPhase)
    : showWhenPhase === currentPhase;
}

export const PAGE_CONFIG: Record<string, PageConfig> = {
  "/": {
    header: {
      showWordmark: true,
      leftLinks: [
        {
          type: "link",
          label: "Profile",
          href: "/profile",
          showWhen: "member",
          icon: "profile",
        },
        {
          type: "link",
          label: "Sign in",
          href: "/login",
          showWhen: "anonymous",
          icon: "sign-in",
        },
      ],
      rightLinks: [
        {
          type: "link",
          label: "Sign up",
          href: "/signup",
          showWhen: "anonymous",
          icon: "sign-up",
        },
        { type: "logout", showWhen: "member" },
      ],
    },
    footer: { showNav: true },
  },
  "/login": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [
        {
          type: "link",
          label: "Sign up",
          href: "/signup",
          showWhen: "anonymous",
          icon: "sign-up",
        },
      ],
    },
    footer: {
      showNav: false,
      useCases: ["device-label", "location", "audit"],
    },
  },
  "/forgot-password": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/login",
      rightLinks: [
        {
          type: "link",
          label: "Sign in",
          href: "/login",
          showWhen: "anonymous",
          icon: "sign-in",
        },
      ],
    },
    footer: {
      showNav: false,
      useCases: ["tokens"],
    },
  },
  "/reset-password": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/login",
    },
    footer: {
      showNav: false,
      useCases: ["password", "tokens"],
    },
  },
  "/verify-email": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile",
    },
    footer: {
      showNav: false,
      useCases: ["tokens"],
    },
  },
  "/signup": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [
        {
          type: "link",
          label: "Sign in",
          href: "/login",
          showWhen: "anonymous",
          icon: "sign-in",
        },
      ],
    },
    footer: {
      showNav: false,
      useCases: ["account", "password", "tokens", "device-label", "audit"],
    },
  },
  "/profile": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: {
      showNav: true,
      useCases: [
        "account",
        "password",
        "preference-cookies",
        "audit",
        "billing",
        "deletion-log",
      ],
    },
  },
  // WHY: docs/adr/0035-access-gates-and-api-runtime.md
  "/billing/return": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile",
    },
    footer: {
      showNav: false,
      useCases: ["billing"],
    },
  },
  "/profile/*": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: {
      showNav: true,
      useCases: ["location", "device-label"],
    },
  },
  "/legal/*": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true },
  },
  "/report-image": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true, useCases: ["notices"] },
  },
  "/admin/*": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile?tab=tools",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true },
  },
  "/manage/*": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile?tab=tools",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true },
  },
  "/solo/setup": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [
        {
          type: "link",
          label: "Leaderboard",
          href: "/solo/leaderboard",
          showWhenFlag: "SOLO_LEADERBOARDS",
          icon: "wreath",
        },
        {
          type: "link",
          label: "Your history",
          href: "/history",
          showWhenFlag: "PLAYER_HISTORY",
          showWhen: "member",
          icon: "scroll",
        },
        {
          type: "link",
          label: "Sign in",
          href: "/login",
          showWhen: "anonymous",
          icon: "sign-in",
        },
        { type: "logout", showWhen: "member" },
      ],
    },
    footer: { showNav: true },
  },
  "/solo/play": {
    header: {
      showWordmark: false,
    },
    footer: {
      showNav: false,
      useCases: ["solo", "ratings"],
    },
  },
  "/solo/results": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [
        {
          type: "link",
          label: "Leaderboard",
          href: "/solo/leaderboard",
          showWhenFlag: "SOLO_LEADERBOARDS",
          icon: "wreath",
        },
        {
          type: "link",
          label: "Your history",
          href: "/history",
          showWhenFlag: "PLAYER_HISTORY",
          showWhen: "member",
          icon: "scroll",
        },
        {
          type: "link",
          label: "Sign in",
          href: "/login",
          showWhen: "anonymous",
          icon: "sign-in",
        },
        { type: "logout", showWhen: "member" },
      ],
    },
    footer: {
      showNav: true,
      useCases: ["solo", "flags"],
    },
  },
  "/solo/leaderboard": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/solo/setup",
      rightLinks: [
        {
          type: "link",
          label: "Your history",
          href: "/history",
          showWhenFlag: "PLAYER_HISTORY",
          showWhen: "member",
          icon: "scroll",
        },
        {
          type: "link",
          label: "Sign in",
          href: "/login",
          showWhen: "anonymous",
          icon: "sign-in",
        },
        { type: "logout", showWhen: "member" },
      ],
    },
    footer: {
      showNav: true,
      useCases: ["solo"],
    },
  },
  "/history": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile",
      rightLinks: [
        {
          type: "link",
          label: "Leaderboard",
          href: "/solo/leaderboard",
          showWhenFlag: "SOLO_LEADERBOARDS",
          icon: "wreath",
        },
        { type: "logout", showWhen: "member" },
      ],
    },
    footer: {
      showNav: true,
      useCases: ["answers", "solo"],
    },
  },
  "/history/*": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/history",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: {
      showNav: true,
      useCases: ["answers", "solo", "flags"],
    },
  },
  "/curator/create": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [
        {
          type: "link",
          label: "Questions",
          href: "/curator/questions",
          showWhenPower: "can-add-questions",
        },
        {
          type: "link",
          label: "History",
          href: "/curator/history",
          showWhenFlag: "CURATOR_HISTORY",
        },
      ],
      rightBadge: { icon: "wreath", label: "Manage" },
    },
    footer: {
      showNav: true,
      useCases: ["uploads", "questions"],
    },
  },
  "/curator/history": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/curator/create",
      rightLinks: [
        {
          type: "link",
          label: "Questions",
          href: "/curator/questions",
          showWhenPower: "can-add-questions",
        },
        {
          type: "link",
          label: "History",
          href: "/curator/history",
          showWhenFlag: "CURATOR_HISTORY",
        },
      ],
      rightBadge: { icon: "wreath", label: "Manage" },
    },
    footer: {
      showNav: true,
      useCases: ["answers"],
    },
  },
  "/curator/history/*": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/curator/history",
      rightLinks: [
        {
          type: "link",
          label: "Questions",
          href: "/curator/questions",
          showWhenPower: "can-add-questions",
        },
        {
          type: "link",
          label: "History",
          href: "/curator/history",
          showWhenFlag: "CURATOR_HISTORY",
        },
      ],
      rightBadge: { icon: "wreath", label: "Manage" },
    },
    footer: {
      showNav: true,
      useCases: ["answers"],
    },
  },
  "/curator/questions": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/curator/create",
      rightLinks: [
        {
          type: "link",
          label: "Questions",
          href: "/curator/questions",
          showWhenPower: "can-add-questions",
        },
        {
          type: "link",
          label: "Import",
          href: "/manage/import",
          showWhenPower: "can-import-quizzes",
        },
      ],
      rightBadge: { icon: "wreath", label: "Manage" },
    },
    footer: {
      showNav: true,
      useCases: ["questions"],
    },
  },
  "/manage/import": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/curator/create",
      rightLinks: [
        {
          type: "link",
          label: "Questions",
          href: "/curator/questions",
          showWhenPower: "can-add-questions",
        },
        {
          type: "link",
          label: "Import",
          href: "/manage/import",
          showWhenPower: "can-import-quizzes",
        },
      ],
      rightBadge: { icon: "wreath", label: "Manage" },
    },
    footer: { showNav: true },
  },
  "/manage/questions": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile?tab=tools",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true, useCases: ["questions"] },
  },
  "/manage/notices": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile?tab=tools",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true, useCases: ["notices"] },
  },
  "/manage/avatars": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/profile?tab=tools",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: { showNav: true },
  },
  "/curator/display": {
    header: {
      hidden: true,
      showWordmark: false,
    },
    footer: { showNav: false },
  },
  "/join": {
    header: {
      showWordmark: true,
      href: "/",
      back: "/",
      rightLinks: [{ type: "logout", showWhen: "member" }],
    },
    footer: {
      showNav: true,
      useCases: ["player", "browser-storage"],
    },
  },
  "/closed": {
    header: { showWordmark: true, href: "/", back: "/" },
    footer: { showNav: true },
  },
  "/quiz/setup": {
    header: {
      showWordmark: false,
      href: "/",
      back: "/join",
      rightLinks: [
        {
          type: "action",
          label: "Leave lobby",
          action: "leaveLobby",
          showWhenPhase: "pending",
        },
      ],
    },
    footer: {
      showNav: true,
      useCases: ["player", "browser-storage"],
    },
  },
  "/quiz/lobby": {
    header: {
      showWordmark: false,
      href: "/",
      leftLinks: [
        {
          type: "link",
          label: "Edit quiz",
          icon: "back",
          href: "/curator/create",
          showWhen: "curator",
          showWhenPhase: "lobby",
        },
      ],
      rightLinks: [
        { type: "cast", showWhen: "curator", showWhenPhase: "lobby" },
        {
          type: "action",
          label: "Close lobby",
          action: "endLobby",
          showWhen: "curator",
        },
        {
          type: "action",
          label: "Leave lobby",
          action: "leaveLobby",
          showWhen: "member",
          hideWhen: "curator",
        },
      ],
    },
    footer: { showNav: true },
  },
  "/quiz/play": {
    header: {
      showWordmark: false,
      // WHY: docs/adr/0035-access-gates-and-api-runtime.md
      rightLinks: [
        {
          type: "action",
          label: "Exit quiz",
          action: "exitQuiz",
          showWhen: "member",
          hideWhen: "curator",
        },
      ],
    },
    footer: {
      showNav: false,
      useCases: ["answers", "ratings"],
    },
  },
  "/quiz/roles": {
    header: {
      showWordmark: false,
    },
    footer: { showNav: true },
  },
  "/quiz/results": {
    header: {
      showWordmark: true,
      href: "/",
    },
    footer: {
      showNav: true,
      useCases: ["answers", "flags"],
    },
  },
  "/mimic/*": {
    header: {
      showWordmark: false,
      href: "/",
      back: "/profile?tab=tools",
    },
    footer: { showNav: false },
  },
};

const FALLBACK: PageConfig = {
  header: { showWordmark: false, href: "/" },
  footer: { showNav: false },
};

export function getPageConfig(pathname: string): PageConfig {
  const exact = PAGE_CONFIG[pathname];
  if (exact) return exact;
  for (const [key, config] of Object.entries(PAGE_CONFIG)) {
    if (key.endsWith("/*") && pathname.startsWith(`${key.slice(0, -2)}/`)) {
      return config;
    }
  }
  return FALLBACK;
}

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export const TEMPLATE_FLAGS: FeatureFlagName[] = [
  "PLAYER_HISTORY",
  "SOLO_LEADERBOARDS",
  "QUIZ_SCORING_MODES",
  "QUIZ_ACCESS_MODES",
  "QUIZ_MAX_PLAYERS",
  "QUIZ_PRESETS",
  "BADGE_DISPLAY",
  "ROLE_SELECTION",
  "QUESTION_RATING",
];

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export const UI_FLAGS: FeatureFlagName[] = [
  ...new Set([
    ...Object.values(PAGE_CONFIG)
      .flatMap((cfg) => [
        ...(cfg.header.leftLinks ?? []),
        ...(cfg.header.rightLinks ?? []),
      ])
      .flatMap((l) =>
        l.type === "link" && l.showWhenFlag ? [l.showWhenFlag] : [],
      ),
    ...TEMPLATE_FLAGS,
  ]),
];
