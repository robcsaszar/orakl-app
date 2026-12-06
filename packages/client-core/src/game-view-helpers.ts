import type { QuestionType } from "@orakl/protocol";

export type TimerState =
  | "correct"
  | "incorrect"
  | "low"
  | "timeout"
  | "counting"
  | "final";

export interface QuestionDisplayContext {
  questionType: QuestionType;
  answers: { id: string; text: string }[];
  matchItems: { left: string[]; right: string[] } | null;
  currentQuestionIndex: number;
  totalQuestions: number;
}

export function applyQuestionDisplay(
  ctx: QuestionDisplayContext,
  msg: {
    questionType?: QuestionType;
    answers: { id: string; text: string }[];
    matchItems?: { left: string[]; right: string[] };
    questionIndex: number;
    totalQuestions: number;
  },
) {
  ctx.questionType = msg.questionType ?? "text_choice";
  ctx.answers = msg.answers;
  ctx.matchItems = msg.matchItems ?? null;
  ctx.currentQuestionIndex = msg.questionIndex;
  ctx.totalQuestions = msg.totalQuestions;
}

export function sortPlayersByScore<T extends { score: number }>(
  players: T[],
): T[] {
  return [...players].sort((a, b) => b.score - a.score);
}

// WHY: docs/adr/0036-wire-protocol-rules.md
export const MAX_LAG_SECONDS = 5;

// WHY: docs/adr/0036-wire-protocol-rules.md
export function compensateForLag(
  timeRemaining: number,
  serverTs: number,
  now: number = Date.now(),
): number {
  const elapsed = Math.floor((now - serverTs) / 1000);
  const lagSeconds = Number.isNaN(elapsed)
    ? 0
    : Math.min(MAX_LAG_SECONDS, Math.max(0, elapsed));
  const floor = timeRemaining > 0 ? 1 : 0;
  return Math.max(floor, timeRemaining - lagSeconds);
}

export function computeTimerRingOffset(
  timerState: TimerState,
  timerFraction: number,
  radius: number,
): number {
  const circumference = 2 * Math.PI * radius;
  if (timerState === "timeout") return circumference;
  return circumference * (1 - timerFraction);
}
