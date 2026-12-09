import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "../src/lib/constants/index.js";
import type { IconSettings } from "../src/lib/types/settings.types.js";
export const iconSettings: IconSettings = {
  iconDir: "src/assets/icons",
  svgoOptions: {
    plugins: [
      {
        name: "preset-default",
        params: {
          overrides: {
            removeViewBox: false,
          },
        },
      },
      {
        name: "removeAttrs",
        params: {
          attrs: ["class"],
        },
      },
      "removeDimensions",
      "removeTitle",
      "removeComments",
      "sortAttrs",
      "removeStyleElement",
      "removeScriptElement",
      "removeEmptyContainers",
      "convertColors",
      "convertPathData",
    ],
  },
};

export const meta = {
  name: SITE_NAME,
  description: SITE_DESCRIPTION,
  keywords: ["quiz", "trivia", "knowledge", "fun", "challenge"],
  url: SITE_URL,
  supportEmail: "help@from.orakl.quest",
  colors: {
    primary: "oklch(84.746% 0.16058 83.298)",
    secondary: "oklch(0.643 0.141 281.67)",
  },
  legal: {
    vat: "",
    registration: "",
  },
};
