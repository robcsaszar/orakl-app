import type { LawfulBasis } from "./ledger.js";

export const EFFECTIVE_DATE = "2026-09-20";

export type ChangelogEntry = { date: string; note: string };

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    date: EFFECTIVE_DATE,
    note: "Terms: the hosting subscription — prices, renewal, the seven-day grace after a failed payment, lifetime, cancellation through Polar's customer portal, and refunds handled by Polar as merchant of record. Privacy: Polar named as the payment processor.",
  },
  {
    date: "2026-09-09",
    note: "First version of these pages, rewritten by hand from the privacy ledger to describe exactly what the app does.",
  },
];

export const basisLabel: Record<LawfulBasis, string> = {
  contract: "Performing our contract with you",
  "legitimate-interest": "Our legitimate interests",
  consent: "Your consent",
  "strictly-necessary": "Strictly necessary to run the service",
};
