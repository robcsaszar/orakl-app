import type {
  AvatarGroup,
  BadgeAward,
  BadgeRunParams,
  DbAvatar,
} from "@orakl/shared";
// WHY: docs/adr/0041-client-session-state-rules.md

import type {
  CuratorStartMessage,
  EmotePack,
  GameAnswerRecord,
  QuestionRating,
  StreakFlourish,
} from "@orakl/protocol";
import type { Membership, ServerPhase } from "@orakl/shared";
import type { AdvanceMode } from "../../../data/game.settings.js";
import type { RatingState } from "../question-rating-state.js";
import type { GameQuestion } from "../types/game.types.js";

export interface PlayerData {
  id: string;
  nickname: string;
  avatar: string;
  emotes: string[];
  score: number;
  status: "pending" | "active" | "disconnected";
  role?: "player" | "observer";
  isCurator?: true;
}

export type FeedbackStatus =
  | "none"
  | "pending"
  | "correct"
  | "incorrect"
  | "timeout";

export interface PlayerSessionView {
  nickname: string;
  lobbyCode: string;
  selectedAvatarId: string;
  playerId: string | null;
  isDisconnected: boolean;
  wasRemoved: boolean;
  lobbyClosed: boolean;
  curatorEditing: boolean;
  connectionLost: boolean;
  isCurator: boolean;
  isLoggedIn: boolean;

  rating: RatingState;
  canRate: boolean;
  // WHY: docs/adr/0041-client-session-state-rules.md
  rate(rating: QuestionRating): void;

  membership: Membership;
  phase: ServerPhase | null;
  showingResult: boolean;

  quizName: string;
  description: string;
  lobbyCategories: string[];
  lobbySeasons: string[];
  lobbyDifficulty: string | null;
  error: string;
  isJoining: boolean;
  isReconnecting: boolean;
  isStarting: boolean;

  lobbyAccessMode: "open" | "invite-only";
  lobbyMaxPlayers: number | null;

  players: PlayerData[];
  sortedPlayers: PlayerData[];
  playerById: Map<string, PlayerData>;
  finalRoster: PlayerData[];

  myBadges: BadgeAward[];
  stoppedAfter: { served: number; planned: number } | null;
  badgeRun: BadgeRunParams | null;
  myBreakdown: GameAnswerRecord[] | null;
  // WHY: docs/adr/0041-client-session-state-rules.md
  resultsReadyCount: number;

  streak: number;
  streakFlourish: StreakFlourish | null;
  streakNonce: number;

  isObserver: boolean;
  selectedRole: "player" | "observer";
  roleSelectionTimeRemaining: number;
  roleSelectionLocked: boolean;
  roleSubmitted: boolean;

  dbAvatars: DbAvatar[];
  avatarGroups: AvatarGroup[];

  avatarPickerOpen: boolean;
  dialogAvatarId: string;
  dialogAvatarSrc: string;
  dialogAvatarTitle: string;
  dialogAvatarDesc: string;
  saveToProfile: boolean;
  identityReady: boolean;
  showSaveToProfileCheckbox: boolean;

  questionType: string;
  answers: { id: string; text: string }[];
  matchItems: { left: string[]; right: string[] } | null;
  selectedLeftItem: string | null;
  selectedRightItem: string | null;
  timerDuration: number;
  advanceMode: AdvanceMode;
  answered: boolean;
  selectedAnswerId: string | null;
  feedbackStatus: FeedbackStatus;
  nextQuestionCountdown: number;
  nextQuestionCountdownTotal: number;
  playerAnswers: Record<string, string>;
  isIntermission: boolean;
  answeredCount: number;
  totalToAnswer: number;
  answeredPlayerIds: Set<string>;
  lastPointsEarned: number;
  undoBudget: number;
  undoRemaining: number;
  canUndo: boolean;
  lastCallSeconds: number;
  currentQuestion: GameQuestion | null;
  timeRemaining: number;
  correctAnswerId: string;
  postAnswerNote: string | undefined;

  emotesEnabled: boolean;
  emotePacks: EmotePack[];
  selectedEmoteIds: string[];
  pickedEmotes: string[];
  activeEmotes: {
    uid: string;
    playerId: string;
    emoteId: string;
    offsetX: number;
    offsetY: number;
  }[];

  hasStoredData: boolean;
  // WHY: docs/adr/0041-client-session-state-rules.md
  routeKey: string;

  init(opts: {
    isLoggedIn: boolean;
    profileAvatarId: string;
    profileEmoteIds?: string[];
    playerId?: string | null;
    isCurator?: boolean;
    curatorNickname?: string;
    curatorAvatarId?: string;
  }): Promise<void>;
  initCodeEntry(): Promise<void>;
  destroy(): void;
  reconnectNow(): void;
  seedLobbyRoster(data: {
    playerId?: string | null;
    players?: PlayerData[];
    accessMode?: "open" | "invite-only";
    maxPlayers?: number | null;
  }): void;
  applyStateMessages(msgs: ReadonlyArray<Record<string, unknown>>): void;
  connectStatusStream(): void;

  validateCode(): Promise<boolean>;
  validateNickname(nick: string): string | null;
  clearStoredData(): void;
  leaveLobby(): Promise<void>;
  connect(nicknameArg: string): Promise<void>;
  selectAnswer(answerId: string): void;
  // WHY: docs/adr/0041-client-session-state-rules.md
  undoAnswer(): void;
  selectMatchItem(column: "left" | "right", item: string): void;
  sendEmote(emoteId: string, offsetX: number, offsetY: number): void;
  submitRoleChoice(): void;
  saveNickname(newNick: string): Promise<string | null>;
  getAvatarSrc(avatarId: string): string;
  toggleEmote(emoteId: string): void;
  profileEmoteIds: string[] | undefined;
  saveEmotesToProfile(): Promise<boolean>;
  getEmoteSrc(emoteId: string): string;
  getEmoteStillSrc(emoteId: string): string;
  getEmoteTitle(emoteId: string): string;
  getMyScore(): number;

  startGame(config: Omit<CuratorStartMessage, "type">): void;
  advanceToNextQuestion(): void;
  pauseGame(): void;
  resumeGame(): void;
  approvePlayer(playerId: string): void;
  rejectPendingPlayer(playerId: string): void;
  removePlayer(playerId: string): void;
  removePlayerAndBlock(playerId: string): void;
  startRoleSelection(): void;
  stopPlaying(): void;
  stopGame(): void;
  // WHY: docs/adr/0041-client-session-state-rules.md
  resetToSetup(): void;
  closeLobby(): Promise<void>;

  openAvatarSelector(): void;
  closeAvatarSelector(): void;
  previewAvatar(av: {
    id: string;
    title: string;
    description: string;
    src: string;
  }): void;
  confirmAvatar(): Promise<void>;
}
