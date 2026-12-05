// WHY: docs/adr/0036-wire-protocol-rules.md

export interface AnswerStyleState {
  correctAnswerId: string;
  selectedAnswerId: string | null;
  answered: boolean;
}

export interface MatchStyleState {
  correctAnswerId: string;
  selectedLeftItem: string | null;
  selectedRightItem: string | null;
  answered: boolean;
}

export function isTrueAnswerText(text: string): boolean {
  return text.toLowerCase() === "true";
}

// WHY: docs/adr/0037-game-and-question-rules.md
export function splitMatchPair(text: string): [string, string] {
  const [left, right] = text.split("|");
  return [left ?? "", right ?? ""];
}
