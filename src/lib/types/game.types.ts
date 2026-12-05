import type { PlayerStatus } from "@orakl/protocol";
import type { MediaCredit, QuestionType } from "@orakl/shared";
import type { Difficulty } from "../../../data/game.settings.js";

export type { PlayerStatus };

export interface LobbyPlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  ready: boolean;
  status: PlayerStatus;
  role: "player" | "observer";
  isEditing?: boolean;
  editedNickname?: string;
  isCurator?: true;
}

export interface CuratorPlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  status: PlayerStatus;
  role?: "player" | "observer";
  hasAnswered?: boolean;
  isCurator?: true;
}

export interface CuratorQuestion {
  questionIndex: number;
  totalQuestions: number;
  text: string;
  categoryId: string;
  difficulty?: Difficulty;
  questionType?: QuestionType;
  answers: { id: string; text: string }[];
  matchItems?: { left: string[]; right: string[] };
  mediaUrl?: string;
  mediaType?: "image" | "audio" | "video";
  mediaCredit?: MediaCredit;
}

// WHY: docs/adr/0036-wire-protocol-rules.md
export interface GameQuestion {
  questionId: string;
  questionIndex: number;
  totalQuestions: number;
  text: string;
  categoryId: string;
  difficulty?: Difficulty;
  questionType?: QuestionType;
  answers: { id: string; text: string }[];
  matchItems?: { left: string[]; right: string[] };
  mediaUrl?: string;
  mediaType?: "image" | "audio" | "video";
  mediaCredit?: MediaCredit;
  timeRemaining: number;
  serverTs: number;
}
