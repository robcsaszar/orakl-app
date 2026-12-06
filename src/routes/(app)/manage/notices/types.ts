export interface Notice {
  id: string;
  createdAt: string;
  decidedAt: string | null;
  status: "open" | "disabled" | "restored" | "rejected";
  kind: "dsa" | "dmca";
  notifierName: string;
  notifierEmail: string;
  reason: string;
  rightOrLaw: string;
  workIdentified: string | null;
  signature: string | null;
  questionId: string | null;
  questionRef: string;
  excerpt: string | null;
  hasImage: boolean;
  imageDisabled: boolean;
  previewUrl: string | null;
  ageHours: number;
  overdue: boolean;
  actions: Array<{
    at: string;
    by: string | null;
    action: string;
    statement: string;
  }>;
}
