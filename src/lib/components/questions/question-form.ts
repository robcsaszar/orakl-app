import type { MediaCredit } from "@orakl/shared";

export interface QuestionFormCategory {
  id: string;
  name: string;
  icon?: string;
  count: number;
}

export interface QuestionFormQuestion {
  id: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  type: "text_choice" | "true_false" | "image_matching";
  question: { text: string; media?: { url: string; credit?: MediaCredit } };
  correctAnswer: string;
  incorrectAnswers: string[];
  matchItems?: { left: string[]; right: string[] };
  // WHY: docs/adr/0042-interface-component-rules.md
  previewUrl?: string;
  source?: { url: string; label?: string };
  postAnswerNote?: string;
  metadata?: { tags?: string[] };
}
