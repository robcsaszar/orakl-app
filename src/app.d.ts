/// <reference path="../.svelte-kit/ambient.d.ts" />

import type {
  AnalyticsState,
  FontPreference,
  ResolvedTheme,
} from "@orakl/shared";

declare global {
  const __APP_VERSION__: string;
  const __BUILD_DATE__: string;

  // WHY: docs/adr/0031-feature-flag-rules.md
  const __FEATURE_SKY__: boolean;
  const __FEATURE_BIRDS__: boolean;
  const __FEATURE_PLAYER_EMOTES__: boolean;
  const __FEATURE_SIGNUP_ROLE_SELECTION__: boolean;
  const __FEATURE_WIP_QUESTION_TYPES__: boolean;

  namespace App {
    interface Error {
      message: string;
      eventId?: string;
      stack?: string;
    }
    interface Locals {
      theme: ResolvedTheme;
      font: FontPreference;
      analytics: AnalyticsState;
    }
  }
}
