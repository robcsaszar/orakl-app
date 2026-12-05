// WHY: docs/adr/0004-phase-derived-route-tree.md

import {
  type CountdownTimer,
  compensateForLag,
  createCountdown,
  dispatchGameFrame,
  type GameFrameSink,
  selectMatchItem as selectMatchItemHelper,
  splitMatchPair,
} from "@orakl/client-core";
import {
  type CuratorStartMessage,
  type EmotePack,
  type GameAnswerRecord,
  type GameErrorMessage,
  type GameQuestionMessage,
  MAX_EMOTE_SET,
  type QuestionRating,
  type ServerMessage,
  type StreakFlourish,
} from "@orakl/protocol";
import type {
  AvatarGroup,
  BadgeAward,
  BadgeRunParams,
  DbAvatar,
  Membership,
  ServerPhase,
} from "@orakl/shared";
import {
  buildAvatarGroups,
  DEFAULT_AVATAR_DESC,
  findPlayer,
  avatars as staticAvatars,
} from "@orakl/shared";
import { getContext, setContext } from "svelte";
import { type AdvanceMode, GAME } from "../../../data/game.settings.js";
import { MAX_NICKNAME_LENGTH } from "../constants/game.constants.js";
import {
  createPlayerSession,
  type PlayerSession,
  type PlayerSessionCallbacks,
  type PlayerSessionDeps,
  type WsStatus,
} from "../player-session.js";
import { preloadImage } from "../preload-image.js";
import {
  ackRating,
  clearRating,
  type RatingState,
  ratingFor,
  tapRating,
} from "../question-rating-state.js";
import { storage } from "../storage.js";
import { toast } from "../toast.js";
import type { GameQuestion } from "../types/game.types.js";
import { releaseWakeLock, requestWakeLock } from "../wakeLock.js";

import type {
  FeedbackStatus,
  PlayerData,
  PlayerSessionView,
} from "./player-session-view.js";

export type { FeedbackStatus, PlayerData } from "./player-session-view.js";

const GAME_ERROR_COPY: Partial<Record<GameErrorMessage["code"], string>> = {
  game_in_progress: "A game is already underway.",
  no_categories: "Select at least one category to start.",
  already_answered: "You already answered this question.",
  observer_forbidden: "Observers can't do that.",
  no_active_game: "No question is open right now.",
  invalid_message: "That action couldn't be processed.",
  internal: "Something went wrong. Try again in a moment.",
  undo_exhausted: "No changes left this game.",
  undo_disabled: "The curator turned answer changes off.",
};

const UNDO_REFUSAL_COPY: Partial<Record<GameErrorMessage["code"], string>> = {
  undo_exhausted: GAME_ERROR_COPY.undo_exhausted,
  not_answered: "Nothing to change yet.",
  undo_disabled: GAME_ERROR_COPY.undo_disabled,
};

export const NOT_CONNECTED_COPY = "Not connected — try again in a moment.";

export const RECONNECT_RETRY_MS = 3_000;
export const RECONNECT_RETRY_MAX = 5;

function isTransientJoinStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

export const STATUS_POLL_MS = 4000;

export const MAX_ACTIVE_EMOTES = 8;

// WHY: docs/adr/0041-client-session-state-rules.md
export const JOIN_ERROR_COPY = {
  device_in_lobby:
    "This device is already in the lobby. Open the game from your existing tab.",
  device_blocked: "You have been removed from this lobby and cannot rejoin.",
  lobby_full: "The lobby is full. You're watching as an observer.",
  failed: "Couldn't join the lobby. Check the code and try again.",
} as const;

export type PlayerSessionFactory = (
  callbacks: PlayerSessionCallbacks,
  deps?: PlayerSessionDeps,
) => PlayerSession;

export class QuizSession implements PlayerSessionView {
  private readonly _sessionFactory: PlayerSessionFactory;

  constructor(opts: { sessionFactory?: PlayerSessionFactory } = {}) {
    this._sessionFactory = opts.sessionFactory ?? createPlayerSession;
  }

  nickname = $state("");
  lobbyCode = $state("");
  selectedAvatarId = $state("");
  playerId = $state<string | null>(null);
  deviceId = $state("");
  isDisconnected = $state(false);
  wasRemoved = $state(false);
  lobbyClosed = $state(false);
  lobbyEndedReason = $state<string | null>(null);
  curatorEditing = $state(false);
  connectionLost = $state(false);
  isLoggedIn = $state(false);
  profileAvatarId = $state("");
  profileEmoteIds = $state<string[] | undefined>(undefined);
  isCurator = $state(false);

  rating = $state<RatingState>(ratingFor(""));
  playedRound = $state(false);
  ratingDisabled = $state(false);
  canRate = $derived(
    this.isLoggedIn &&
      !this.ratingDisabled &&
      (this.isCurator || this.playedRound),
  );

  membership = $state<Membership>("none");
  phase = $state<ServerPhase | null>(null);
  showingResult = $state(false);

  quizName = $state("");
  description = $state("");
  lobbyCategories = $state<string[]>([]);
  lobbySeasons = $state<string[]>([]);
  lobbyDifficulty = $state<string | null>(null);
  error = $state("");
  isJoining = $state(false);
  isReconnecting = $state(false);
  isStarting = $state(false);

  lobbyAccessMode = $state<"open" | "invite-only">("open");
  lobbyMaxPlayers = $state<number | null>(null);

  players = $state<PlayerData[]>([]);
  sortedPlayers = $derived([...this.players].sort((a, b) => b.score - a.score));
  // WHY: docs/adr/0041-client-session-state-rules.md
  finalRoster = $state<PlayerData[]>([]);

  myBadges = $state<BadgeAward[]>([]);
  stoppedAfter = $state<{ served: number; planned: number } | null>(null);
  badgeRun = $state<BadgeRunParams | null>(null);
  myBreakdown = $state<GameAnswerRecord[] | null>(null);
  streak = $state(0);
  streakFlourish = $state<StreakFlourish | null>(null);
  streakNonce = $state(0);
  // WHY: docs/adr/0041-client-session-state-rules.md
  resultsReadyCount = $state(0);

  isObserver = $state(false);
  selectedRole = $state<"player" | "observer">("player");
  roleSelectionTimeRemaining = $state(0);
  roleSelectionLocked = $state(false);
  roleSubmitted = $state(false);

  dbAvatars = $state<DbAvatar[]>([]);
  avatarGroups = $state<AvatarGroup[]>([]);
  avatarSrcMap = $derived(
    new Map([
      ...staticAvatars.map((a) => [a.id, a.src] as const),
      ...this.dbAvatars.map((a) => [a.id, a.src] as const),
    ]),
  );
  playerById = $derived(new Map(this.players.map((p) => [p.id, p])));

  avatarPickerOpen = $state(false);
  dialogAvatarId = $state("");
  dialogAvatarSrc = $state("");
  dialogAvatarTitle = $state("");
  dialogAvatarDesc = $state("");
  saveToProfile = $state(false);
  // WHY: docs/adr/0041-client-session-state-rules.md
  identityReady = $state(false);
  showSaveToProfileCheckbox = $derived(this.isLoggedIn);

  currentQuestion = $state<GameQuestion | null>(null);
  timeRemaining = $state(0);
  correctAnswerId = $state("");
  // WHY: docs/adr/0041-client-session-state-rules.md
  postAnswerNote = $state<string | undefined>(undefined);
  questionType = $state("text_choice");
  answers = $state<{ id: string; text: string }[]>([]);
  matchItems = $state<{ left: string[]; right: string[] } | null>(null);
  selectedLeftItem = $state<string | null>(null);
  selectedRightItem = $state<string | null>(null);
  timerDuration = $state(30);
  advanceMode = $state<AdvanceMode>("auto_5");
  answered = $state(false);
  selectedAnswerId = $state<string | null>(null);
  feedbackStatus = $state<FeedbackStatus>("none");
  nextQuestionCountdown = $state(0);
  nextQuestionCountdownTotal = $derived(
    this.advanceMode === "manual"
      ? 0
      : GAME.roundConfig.autoAdvanceMsMap[this.advanceMode] / 1000,
  );
  playerAnswers = $state<Record<string, string>>({});
  isIntermission = $state(false);
  answeredCount = $state(0);
  totalToAnswer = $state(0);
  // WHY: docs/adr/0041-client-session-state-rules.md
  answeredPlayerIds = $state<Set<string>>(new Set());
  lastPointsEarned = $state(0);

  undoBudget = $state(0);
  undoRemaining = $state(0);
  canUndo = $derived(
    this.undoBudget > 0 &&
      this.undoRemaining > 0 &&
      this.answered &&
      !this.correctAnswerId &&
      !this.isObserver &&
      !this.isIntermission &&
      this.timeRemaining > 0,
  );
  lastCallSeconds = $state(0);

  emotesEnabled = $state(false);
  emotePacks = $state<EmotePack[]>([]);
  selectedEmoteIds = $state<string[]>([]);
  emoteSrcMap = $derived(
    new Map(
      this.emotePacks.flatMap((p) =>
        p.emotes.map((e) => [e.id, e.src] as const),
      ),
    ),
  );
  emoteStillSrcMap = $derived(
    new Map(
      this.emotePacks.flatMap((p) =>
        p.emotes.map((e) => [e.id, e.stillSrc] as const),
      ),
    ),
  );
  pickedEmotes = $derived(
    this.emotesEnabled
      ? (findPlayer(this.players, this.playerId)?.emotes ?? [])
      : [],
  );
  activeEmotes = $state<
    {
      uid: string;
      playerId: string;
      emoteId: string;
      offsetX: number;
      offsetY: number;
    }[]
  >([]);

  hasStoredData = $derived(!!this.nickname && !!this.playerId);
  routeKey = $derived(`${this.membership}:${this.phase ?? "none"}`);

  private _session: PlayerSession | null = null;
  private _countdownTimer: CountdownTimer | null = null;
  private _lastCallTimer: CountdownTimer | null = null;
  private _statusPollTimer: ReturnType<typeof setInterval> | null = null;
  private _joinRetries = 0;
  private _joinRetryTimer: ReturnType<typeof setTimeout> | null = null;
  // WHY: docs/adr/0041-client-session-state-rules.md
  private _destroyed = false;
  // WHY: docs/adr/0041-client-session-state-rules.md
  private _pendingSelfEmotes = 0;

  getAvatarSrc(avatarId: string): string {
    return this.avatarSrcMap.get(avatarId) ?? "";
  }

  getEmoteSrc(emoteId: string): string {
    return this.emoteSrcMap.get(emoteId) ?? "";
  }

  getEmoteStillSrc(emoteId: string): string {
    return this.emoteStillSrcMap.get(emoteId) ?? "";
  }

  getEmoteTitle(emoteId: string): string {
    for (const pack of this.emotePacks)
      for (const e of pack.emotes) if (e.id === emoteId) return e.title;
    return emoteId;
  }

  toggleEmote(emoteId: string) {
    const ids = this.selectedEmoteIds;
    if (ids.includes(emoteId)) {
      this.selectedEmoteIds = ids.filter((id) => id !== emoteId);
    } else if (ids.length < MAX_EMOTE_SET) {
      this.selectedEmoteIds = [...ids, emoteId];
    } else {
      return;
    }
    storage.setEmotes(this.selectedEmoteIds);
  }

  getMyScore(): number {
    return findPlayer(this.players, this.playerId)?.score ?? 0;
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  private patchSelfPlayer(
    fields: Partial<Pick<PlayerData, "nickname" | "avatar">>,
  ): () => void {
    // WHY: docs/adr/0041-client-session-state-rules.md
    const selfId = this.playerId;
    const idx = this.players.findIndex((p) => p.id === selfId);
    if (idx === -1) return () => {};
    const before: Partial<Pick<PlayerData, "nickname" | "avatar">> = {};
    if ("nickname" in fields) before.nickname = this.players[idx].nickname;
    if ("avatar" in fields) before.avatar = this.players[idx].avatar;
    this.players[idx] = { ...this.players[idx], ...fields };
    return () => {
      const i = this.players.findIndex((p) => p.id === selfId);
      if (i !== -1) this.players[i] = { ...this.players[i], ...before };
    };
  }

  private applyLobbyMeta(meta: {
    quizName?: string | null;
    description?: string | null;
    categories?: string[] | null;
    seasons?: string[] | null;
    difficulty?: string | null;
  }) {
    this.quizName = meta.quizName ?? "";
    this.description = meta.description ?? "";
    this.lobbyCategories = Array.isArray(meta.categories)
      ? meta.categories
      : [];
    this.lobbySeasons = Array.isArray(meta.seasons) ? meta.seasons : [];
    this.lobbyDifficulty = meta.difficulty ?? null;
  }

  private setPhase(next: ServerPhase | null) {
    this.phase = next;
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  seedLobbyRoster(data: {
    playerId?: string | null;
    players?: PlayerData[];
    accessMode?: "open" | "invite-only";
    maxPlayers?: number | null;
  }) {
    if (data.playerId) this.playerId = data.playerId;
    if (data.accessMode) this.lobbyAccessMode = data.accessMode;
    if (data.maxPlayers !== undefined) this.lobbyMaxPlayers = data.maxPlayers;
    if (data.players?.length) this.players = data.players;
  }

  private getSession(): PlayerSession {
    if (!this._session) {
      this._session = this._sessionFactory(
        {
          onMessage: (msg) => this.handleMessage(msg),
          onStatus: (status) => this.onConnectionStatus(status),
          onFatal: () => this.onConnectionFatal(),
        },
        // WHY: docs/adr/0041-client-session-state-rules.md
        { lobbyCode: () => this.lobbyCode || null },
      );
    }
    return this._session;
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  private onConnectionStatus(status: WsStatus) {
    if (!this.playerId) return;
    if (status === "reconnecting") {
      this.isReconnecting = true;
      this.isDisconnected = true;
      releaseWakeLock();
    } else if (status === "open") {
      this.isReconnecting = false;
      this.isDisconnected = false;
    }
  }

  reconnectNow() {
    this._session?.reconnectNow();
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  private onConnectionFatal() {
    this.isReconnecting = false;
    this.isDisconnected = false;
    releaseWakeLock();
    this._session?.destroy();
    this._session = null;
    storage.removePlayerId();
    storage.removeLobbyCode();
    this.playerId = null;
    this.lobbyCode = "";
    this.membership = "none";
    this.setPhase(null);
    this.connectionLost = true;
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  connectStatusStream() {
    if (this._statusPollTimer !== null || this._destroyed) return;
    // WHY: docs/adr/0041-client-session-state-rules.md
    const code = this.lobbyCode.trim().toLowerCase();
    const poll = async () => {
      try {
        // WHY: docs/adr/0041-client-session-state-rules.md
        const res = await fetch(
          code ? `/api/lobby?code=${encodeURIComponent(code)}` : "/api/lobby",
        );
        const data = await res.json();
        if (this._destroyed) return;
        if (res.ok && data.active) {
          if (!this.lobbyCode && data.code) {
            this.lobbyCode = data.code as string;
            storage.setLobbyCode(this.lobbyCode);
          }
          this.applyLobbyMeta(data);
          if (this.membership === "none" && this.phase === null) {
            this.setPhase("lobby");
          }
        } else {
          this.applyLobbyMeta({});
          // WHY: docs/adr/0041-client-session-state-rules.md
          if (this.membership === "none" && !this.lobbyCode) {
            this.setPhase(null);
          }
        }
      } catch {
        // WHY: docs/adr/0041-client-session-state-rules.md
      }
    };
    void poll();
    this._statusPollTimer = setInterval(() => void poll(), STATUS_POLL_MS);
  }

  private stopStatusPolling() {
    if (this._statusPollTimer !== null) {
      clearInterval(this._statusPollTimer);
      this._statusPollTimer = null;
    }
  }

  private connectToStreams() {
    this.getSession().connect();
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  applyStateMessages(msgs: ReadonlyArray<Record<string, unknown>>) {
    for (const msg of msgs) this.handleMessage(msg);
  }

  async validateCode(): Promise<boolean> {
    if (!this.lobbyCode.trim()) return false;
    this.isJoining = true;
    this.error = "";
    try {
      const code = this.lobbyCode.trim().toLowerCase();
      const res = await fetch(`/api/lobby?code=${encodeURIComponent(code)}`);
      const data = await res.json();
      if (this._destroyed) return false;
      if (res.ok && data.active) {
        this.applyLobbyMeta(data);
        return true;
      }
      const fallback = await fetch("/api/lobby");
      const fallbackData = await fallback.json();
      if (this._destroyed) return false;
      if (fallback.ok && fallbackData.active) {
        this.applyLobbyMeta(fallbackData);
        return true;
      }
      this.error =
        data.error ?? "No active lobby. Ask the curator to start one.";
      return false;
    } catch {
      if (this._destroyed) return false;
      this.error = "Could not reach the game server.";
      return false;
    } finally {
      this.isJoining = false;
    }
  }

  clearStoredData() {
    storage.removeNickname();
    storage.removeAvatar();
    storage.removeEmotes();
    storage.removePlayerId();
    storage.removeLobbyCode();
    this.nickname = "";
    this.lobbyCode = "";
    this.selectedAvatarId = "";
    this.selectedEmoteIds = [];
    this.playerId = null;
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  async leaveLobby() {
    try {
      const res = await fetch("/api/lobby/me", { method: "DELETE" });
      if (!res.ok) {
        toast.error("Couldn't leave. Try again.");
        return;
      }
    } catch {
      toast.error("Couldn't leave. Try again.");
      return;
    }
    this.destroy();
    storage.removePlayerId();
    storage.removeLobbyCode();
    this.playerId = null;
    this.lobbyCode = "";
    this.isReconnecting = false;
    this.isDisconnected = false;
    this.membership = "none";
    this.setPhase(null);
  }

  validateNickname(nick: string): string | null {
    if (!nick) return "Nickname is required";
    if (nick.length > MAX_NICKNAME_LENGTH)
      return `Nickname must be ${MAX_NICKNAME_LENGTH} characters or fewer`;
    return null;
  }

  private failJoin(message: string) {
    this.error = message;
    this.isJoining = false;
    if (this.isReconnecting) {
      this.membership = "none";
      this.setPhase(null);
      this.isReconnecting = false;
      this.isDisconnected = false;
      this.playerId = null;
      storage.removePlayerId();
      storage.removeLobbyCode();
      return;
    }
    this.connectStatusStream();
  }

  async connect(nicknameArg: string) {
    if (this._destroyed) return;
    this.stopStatusPolling();
    this.isJoining = true;
    this.error = "";
    this.connectionLost = false;

    try {
      const storedPlayerId = this.playerId;
      // WHY: docs/adr/0041-client-session-state-rules.md
      const emoteIds = [...new Set(this.selectedEmoteIds)]
        .filter((id) => this.emoteSrcMap.has(id))
        .slice(0, MAX_EMOTE_SET);
      const joinData: Record<string, unknown> = {
        nickname: nicknameArg,
        avatarId: this.selectedAvatarId,
        role: this.selectedRole,
        code: this.lobbyCode || undefined,
        ...(this.deviceId ? { deviceId: this.deviceId } : {}),
        ...(emoteIds.length > 0 ? { emoteIds } : {}),
      };
      if (storedPlayerId) joinData.playerId = storedPlayerId;

      const joinUrl = this.lobbyCode
        ? `/api/lobby/join?code=${encodeURIComponent(this.lobbyCode)}`
        : "/api/lobby/join";
      const res = await fetch(joinUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(joinData),
      });
      if (this._destroyed) return;

      if (!res.ok) {
        if (this.isReconnecting && isTransientJoinStatus(res.status)) {
          this.retryReconnectJoin(nicknameArg);
          return;
        }
        // WHY: docs/adr/0041-client-session-state-rules.md
        const errorData = await res.json().catch(() => null);
        if (this._destroyed) return;
        if (errorData === null) {
          if (this.isReconnecting) {
            this.retryReconnectJoin(nicknameArg);
            return;
          }
          this.failJoin("Could not connect to the game server.");
          return;
        }
        if (errorData.code === "device_blocked") {
          // WHY: docs/adr/0041-client-session-state-rules.md
          storage.removePlayerId();
          this.playerId = null;
          this.failJoin(JOIN_ERROR_COPY.device_blocked);
          return;
        }
        this.failJoin(
          errorData.code === "device_in_lobby"
            ? JOIN_ERROR_COPY.device_in_lobby
            : errorData.error || JOIN_ERROR_COPY.failed,
        );
        return;
      }

      const joinResult = await res.json();
      if (this._destroyed) return;
      this.playerId = joinResult.playerId;
      if (joinResult.role) {
        this.isObserver = joinResult.role === "observer";
        this.selectedRole = joinResult.role;
      }
      if (joinResult.coerced) {
        toast.info(
          joinResult.coerced === "late_join"
            ? "The game is already underway — you're watching as an observer."
            : JOIN_ERROR_COPY.lobby_full,
        );
      }
      if (this.playerId) storage.setPlayerId(this.playerId);
      if (this.lobbyCode) storage.setLobbyCode(this.lobbyCode);
      storage.setNickname(nicknameArg.trim());
      if (this.selectedAvatarId) storage.setAvatar(this.selectedAvatarId);

      if (joinResult.status === "pending") {
        this.membership = "pending";
        this.applyLobbyMeta(joinResult);
      }

      // WHY: docs/adr/0041-client-session-state-rules.md
      this.connectToStreams();

      this._joinRetries = 0;
      this.isReconnecting = false;
      this.isDisconnected = false;
      if (joinResult.status !== "pending") {
        this.membership = "active";
        if (this.phase === null) this.setPhase("lobby");
        this.applyLobbyMeta(joinResult);
      }
      this.isJoining = false;
    } catch (err) {
      if (this._destroyed) return;
      console.error("[QuizSession] connect error:", err);
      if (this.isReconnecting) {
        this.retryReconnectJoin(nicknameArg);
        return;
      }
      this.failJoin("Could not connect to the game server.");
    }
  }

  private retryReconnectJoin(nickname: string) {
    if (this._destroyed) return;
    this.isJoining = false;
    if (this._joinRetries >= RECONNECT_RETRY_MAX) {
      this._joinRetries = 0;
      this.failJoin("Could not reach the game server.");
      return;
    }
    this._joinRetries++;
    this._joinRetryTimer = setTimeout(() => {
      this._joinRetryTimer = null;
      void this.connect(nickname);
    }, RECONNECT_RETRY_MS);
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  private async connectAsCurator() {
    if (this.membership === "none") return;
    this.isReconnecting = true;
    this.connectToStreams();
    this.isReconnecting = false;
    this.isDisconnected = false;
  }

  private readonly _sink: GameFrameSink = {
    onLobbyUpdate: (msg) => {
      this.players = [...msg.players];
      if (msg.accessMode !== undefined) this.lobbyAccessMode = msg.accessMode;
      if (msg.maxPlayers !== undefined) this.lobbyMaxPlayers = msg.maxPlayers;
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (msg.quizName !== undefined) {
        this.applyLobbyMeta({
          quizName: msg.quizName,
          description: msg.description,
          categories: msg.categories ? [...msg.categories] : undefined,
          seasons: msg.seasons ? [...msg.seasons] : undefined,
          difficulty: msg.difficulty,
        });
      }
      const myId = this.playerId;
      if (myId) {
        const me = findPlayer(msg.players, myId);
        if (me && me.nickname !== storage.getNickname()) {
          storage.setNickname(me.nickname);
          this.nickname = me.nickname;
        }
        // WHY: docs/adr/0041-client-session-state-rules.md
        if (me) this.isObserver = me.role === "observer";
        if (me?.status === "active" && this.membership === "pending")
          this.onApproved(me.role === "observer");
      }
    },
    onLobbyEnded: (msg) => {
      this.lobbyClosed = true;
      this.lobbyEndedReason = msg.reason ?? null;
      storage.removePlayerId();
      storage.removeLobbyCode();
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (this.isCurator) storage.removeQuizConfig();
      this.playerId = null;
      this.lobbyCode = "";
      this.membership = "none";
      this.setPhase(null);
      this.isReconnecting = false;
      this.isDisconnected = false;
      releaseWakeLock();
      this.isJoining = false;
      this._session?.destroy();
      this._session = null;
    },
    onLobbyReset: () => {
      this.showingResult = false;
      this.stoppedAfter = null;
      this.setPhase("lobby");
      this.curatorEditing = true;
    },
    onGameStart: (msg) => {
      this.isStarting = false;
      this.curatorEditing = false;
      this.myBadges = [];
      this.stoppedAfter = null;
      this.badgeRun = null;
      this.myBreakdown = null;
      this.finalRoster = [];
      this.resultsReadyCount = 0;
      this.streak = 0;
      this.streakFlourish = null;
      this.streakNonce = 0;
      this.timerDuration = msg.timerDuration;
      if (msg.advanceMode) this.advanceMode = msg.advanceMode;
      this.undoBudget = msg.undoBudget ?? 0;
      this.undoRemaining = this.undoBudget;
    },
    onIntermission: () => {
      this.isIntermission = true;
      this._countdownTimer?.stop();
      this.stopLastCall();
    },
    onResume: () => {
      this.isIntermission = false;
      if (this.showingResult) this.startNextQuestionCountdown();
    },
    onQuestion: (msg) => {
      this.isIntermission = false;
      this.showQuestion(msg);
    },
    onTick: (msg) => {
      this.timeRemaining = compensateForLag(msg.timeRemaining, msg.serverTs);
      // WHY: docs/adr/0041-client-session-state-rules.md
      if ("answeredCount" in msg && msg.answeredCount !== undefined)
        this.answeredCount = msg.answeredCount;
      if ("answeredTotal" in msg && msg.answeredTotal !== undefined)
        this.totalToAnswer = msg.answeredTotal;
    },
    onPlayerAnswered: (msg) => {
      this.answeredPlayerIds = new Set(this.answeredPlayerIds).add(
        msg.playerId,
      );
    },
    onPlayerUnanswered: (msg) => {
      const ids = new Set(this.answeredPlayerIds);
      ids.delete(msg.playerId);
      this.answeredPlayerIds = ids;
      this.answeredCount = msg.answeredCount;
      this.totalToAnswer = msg.totalCount;
    },
    onLastCall: (msg) => {
      this.startLastCall(msg.seconds);
    },
    onLastCallCancelled: () => {
      this.stopLastCall();
    },
    onRoundResult: (msg) => {
      this.stopLastCall();
      this.showRoundResult(msg);
      preloadImage(msg.nextMediaUrl);
    },
    onFinalScores: (msg) => {
      this.showFinalScores(msg);
    },
    onResultsReady: () => {
      this.resultsReadyCount++;
    },
    onRoleSelectionStart: (msg) => {
      this.setPhase("role_selection");
      this.players = msg.players;
      this.roleSelectionTimeRemaining = msg.timeRemaining;
      this.roleSelectionLocked = false;
      this.roleSubmitted = false;
      this.selectedRole = storage.getRole() ?? "player";
    },
    onRoleSelectionUpdate: (msg) => {
      this.players = msg.players;
      this.roleSelectionTimeRemaining = msg.timeRemaining;
    },
    onRoleSelectionLocked: (msg) => {
      this.players = msg.players;
      this.roleSelectionLocked = true;
      const me = findPlayer(msg.players, this.playerId);
      this.isObserver = me?.role === "observer";
      this.selectedRole = me?.role ?? "player";
      storage.setRole(this.selectedRole);
      this.setPhase("final_scores");
    },
    onPlayerEmote: (msg) => {
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (msg.playerId === this.playerId && this._pendingSelfEmotes > 0) {
        this._pendingSelfEmotes--;
        return;
      }
      this.addEmote(msg.playerId, msg.emoteId, msg.offsetX, msg.offsetY);
    },
    onPlayerRemoved: (msg) => {
      if (msg.playerId === this.playerId) {
        storage.removePlayerId();
        storage.removeLobbyCode();
        this.playerId = null;
        this.lobbyCode = "";
        this._session?.destroy();
        this._session = null;
        this.wasRemoved = true;
      }
    },
    onRateAck: (msg) => {
      if (msg.reason === "disabled") {
        this.ratingDisabled = true;
        this.rating = clearRating(this.rating);
        return;
      }
      const r = ackRating(this.rating, msg.questionId, msg.ok);
      this.rating = r.state;
      if (r.send) this.sendRating(r.send);
    },
    onUndoAck: (msg) => {
      if (!msg.ok) {
        toast.error(
          (msg.reason && UNDO_REFUSAL_COPY[msg.reason]) ??
            "Couldn't change the answer.",
        );
        return;
      }
      this.answered = false;
      this.selectedAnswerId = null;
      this.selectedLeftItem = null;
      this.selectedRightItem = null;
      this.feedbackStatus = "none";
      this.undoRemaining = msg.remaining;
    },
    onGameError: (msg) => {
      this.isStarting = false;
      toast.error(GAME_ERROR_COPY[msg.code] ?? msg.message);
    },
    onSessionToken: (msg) => {
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (msg.token) return;
      void fetch("/api/lobby/session/refresh", { method: "POST" }).catch(
        () => {},
      );
    },
  };

  // WHY: docs/adr/0041-client-session-state-rules.md
  private onApproved(asObserver: boolean) {
    this.membership = "active";
    this.setPhase("lobby");
    this.isDisconnected = false;
    this.isReconnecting = false;
    if (asObserver) {
      // WHY: docs/adr/0041-client-session-state-rules.md
      this.isObserver = true;
      this.selectedRole = "observer";
    }
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  private handleMessage(rawMsg: Record<string, unknown>) {
    const msg = rawMsg as { type: string } & Record<string, unknown>;
    switch (msg.type) {
      case "lobby:approved":
        this.onApproved(!!msg.midGame);
        return;
      case "lobby:rejected":
        this.error = "Your request to join was declined.";
        this._session?.destroy();
        this._session = null;
        storage.removePlayerId();
        this.playerId = null;
        this.membership = "none";
        return;
    }
    dispatchGameFrame(msg as unknown as ServerMessage, this._sink);
  }

  private startLastCall(seconds: number) {
    this._lastCallTimer?.stop();
    this.lastCallSeconds = seconds;
    this._lastCallTimer = createCountdown({
      onTick: (t) => {
        this.lastCallSeconds = t;
      },
      onExpire: () => {},
    });
    this._lastCallTimer.start(seconds);
  }

  private stopLastCall() {
    this._lastCallTimer?.stop();
    this._lastCallTimer = null;
    this.lastCallSeconds = 0;
  }

  private showQuestion(msg: GameQuestionMessage) {
    this._countdownTimer?.stop();
    this.stopLastCall();
    this.nextQuestionCountdown = 0;
    this.showingResult = false;
    this.setPhase("playing");
    requestWakeLock();
    this.currentQuestion = msg;
    this.correctAnswerId = "";
    this.postAnswerNote = undefined;
    this.timeRemaining = compensateForLag(msg.timeRemaining, msg.serverTs);
    this.questionType = msg.questionType ?? "text_choice";
    this.answers = msg.answers;
    this.matchItems = msg.matchItems ?? null;
    this.selectedLeftItem = null;
    this.selectedRightItem = null;
    this.answered = false;
    this.selectedAnswerId = null;
    this.playerAnswers = {};
    this.feedbackStatus = "none";
    this.activeEmotes = [];
    this.rating = ratingFor(msg.questionId);
    this.playedRound = false;
    this.answeredCount = msg.answeredCount ?? 0;
    this.totalToAnswer = msg.answeredTotal ?? 0;
    this.answeredPlayerIds = new Set();
    this.lastPointsEarned = 0;
    if (msg.undoRemaining !== undefined) this.undoRemaining = msg.undoRemaining;
    if (msg.lastCallSeconds) this.startLastCall(msg.lastCallSeconds);
    // WHY: docs/adr/0041-client-session-state-rules.md
    if (msg.yourAnswerId) {
      this.answered = true;
      this.selectedAnswerId = msg.yourAnswerId;
      this.feedbackStatus = "pending";
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (
        this.questionType === "image_matching" &&
        msg.yourAnswerId.includes("|")
      ) {
        const [left, right] = splitMatchPair(msg.yourAnswerId);
        this.selectedLeftItem = left ?? null;
        this.selectedRightItem = right ?? null;
      }
    }
    // WHY: docs/adr/0041-client-session-state-rules.md
    this._pendingSelfEmotes = 0;
  }

  selectAnswer(answerId: string) {
    if (this.answered || this.isObserver) return;
    // WHY: docs/adr/0041-client-session-state-rules.md
    if (!this.playerId) return;
    if (this.timeRemaining <= 0) return;
    // WHY: docs/adr/0041-client-session-state-rules.md
    if (!this.canSend()) return;
    this.answered = true;
    this.selectedAnswerId = answerId;
    this.feedbackStatus = "pending";
    this.getSession().send({ type: "player:answer", answerId });
  }

  private canSend(): boolean {
    if (this.getSession().isConnected()) return true;
    toast.error(NOT_CONNECTED_COPY);
    return false;
  }

  undoAnswer() {
    this.getSession().send({ type: "player:undo" });
  }

  rate(rating: QuestionRating) {
    const r = tapRating(this.rating, rating);
    this.rating = r.state;
    if (r.send) this.sendRating(r.send);
  }

  private sendRating(rating: QuestionRating) {
    if (!this.rating.questionId) return;
    this.getSession().send({
      type: "player:rate",
      questionId: this.rating.questionId,
      rating,
    });
  }

  selectMatchItem(column: "left" | "right", item: string) {
    if (this.answered || this.isObserver) return;
    const result = selectMatchItemHelper(
      {
        selectedLeftItem: this.selectedLeftItem,
        selectedRightItem: this.selectedRightItem,
      },
      column,
      item,
    );
    this.selectedLeftItem = result.selectedLeftItem;
    this.selectedRightItem = result.selectedRightItem;
    if (!result.answerId) return;
    this.selectAnswer(result.answerId);
    if (!this.answered) {
      this.selectedLeftItem = null;
      this.selectedRightItem = null;
    }
  }

  private addEmote(
    playerId: string,
    emoteId: string,
    offsetX: number,
    offsetY: number,
  ): string {
    const uid = Math.random().toString(36).slice(2);
    this.activeEmotes = [
      ...this.activeEmotes,
      { uid, playerId, emoteId, offsetX, offsetY },
    ].slice(-MAX_ACTIVE_EMOTES);
    setTimeout(() => {
      this.activeEmotes = this.activeEmotes.filter((e) => e.uid !== uid);
    }, 1600);
    return uid;
  }

  sendEmote(emoteId: string, offsetX: number, offsetY: number) {
    if ((!this.answered && this.phase !== "final_scores") || !this.playerId)
      return;
    // WHY: docs/adr/0041-client-session-state-rules.md
    this.addEmote(this.playerId, emoteId, offsetX, offsetY);
    this._pendingSelfEmotes++;
    this.getSession().send({
      type: "player:emote",
      emoteId,
      offsetX,
      offsetY,
    });
  }

  private showRoundResult(msg: {
    correctAnswerId: string;
    players: PlayerData[];
    playerAnswers: Record<string, string>;
    postAnswerNote?: string;
    yourStreak?: { streak: number; flourish: StreakFlourish | null };
    countdownRemaining?: number;
  }) {
    this.showingResult = true;
    this.playedRound = !this.isObserver && msg.yourStreak !== undefined;
    this.streak = msg.yourStreak?.streak ?? 0;
    this.streakFlourish = msg.yourStreak?.flourish ?? null;
    if (msg.yourStreak) this.streakNonce++;
    // WHY: docs/adr/0041-client-session-state-rules.md
    const prevScore = this.getMyScore();
    this.correctAnswerId = msg.correctAnswerId;
    this.postAnswerNote = msg.postAnswerNote;
    this.playerAnswers = msg.playerAnswers || {};
    if (this.isObserver) {
      this.feedbackStatus = "none";
    } else if (
      !this.answered ||
      !this.selectedAnswerId ||
      (this.playerId && !msg.playerAnswers[this.playerId])
    ) {
      this.feedbackStatus = "timeout";
    } else if (this.selectedAnswerId === msg.correctAnswerId) {
      this.feedbackStatus = "correct";
    } else {
      this.feedbackStatus = "incorrect";
    }
    this.players = msg.players;
    this.lastPointsEarned =
      this.feedbackStatus === "correct"
        ? Math.max(0, this.getMyScore() - prevScore)
        : 0;
    this.startNextQuestionCountdown(msg.countdownRemaining);
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  private startNextQuestionCountdown(from?: number) {
    const total = this.nextQuestionCountdownTotal;
    if (total === 0) return;
    const start = from ?? total;
    if (start <= 0) return;
    this.nextQuestionCountdown = start;
    this._countdownTimer?.stop();
    this._countdownTimer = createCountdown({
      onTick: (t) => {
        this.nextQuestionCountdown = t;
      },
      onExpire: () => {},
    });
    this._countdownTimer.start(start);
  }

  private showFinalScores(msg: {
    players: PlayerData[];
    yourBadges?: BadgeAward[];
    badgeRun?: BadgeRunParams;
    yourBreakdown?: GameAnswerRecord[];
    stopped?: { served: number; planned: number };
  }) {
    this.setPhase("final_scores");
    this.stoppedAfter = msg.stopped ?? null;
    this._countdownTimer?.stop();
    this.nextQuestionCountdown = 0;
    releaseWakeLock();
    this.players = msg.players;
    this.finalRoster = msg.players;
    if (msg.yourBadges) {
      this.myBadges = msg.yourBadges;
      this.badgeRun = msg.badgeRun ?? null;
    }
    if (msg.yourBreakdown) this.myBreakdown = msg.yourBreakdown;
    const me = findPlayer(msg.players, this.playerId);
    if (me?.role) {
      this.isObserver = me.role === "observer";
      this.selectedRole = me.role;
    }
  }

  submitRoleChoice() {
    // WHY: docs/adr/0041-client-session-state-rules.md
    if (!this.getSession().isConnected()) {
      // WHY: docs/adr/0041-client-session-state-rules.md
      this.error = "";
      this.error = "Not connected — your role wasn't submitted. Try again.";
      return;
    }
    this.error = "";
    this.roleSubmitted = true;
    this.getSession().send({ type: "player:role", role: this.selectedRole });
  }

  // WHY: docs/adr/0041-client-session-state-rules.md

  startGame(config: Omit<CuratorStartMessage, "type">) {
    if (!this.canSend()) return;
    this.isStarting = true;
    this.getSession().send({ type: "curator:start", ...config });
  }

  advanceToNextQuestion() {
    this.getSession().send({ type: "curator:advance" });
  }

  pauseGame() {
    if (!this.canSend()) return;
    this.isIntermission = true;
    this.getSession().send({ type: "curator:intermission", action: "start" });
  }

  resumeGame() {
    if (!this.canSend()) return;
    this.isIntermission = false;
    this.getSession().send({ type: "curator:intermission", action: "end" });
  }

  approvePlayer(playerId: string) {
    this.getSession().send({
      type: "curator:player",
      playerId,
      action: "approve",
    });
  }

  rejectPendingPlayer(playerId: string) {
    this.getSession().send({
      type: "curator:player",
      playerId,
      action: "reject",
    });
  }

  removePlayer(playerId: string) {
    if (!confirm("Remove this player?")) return;
    this.getSession().send({
      type: "curator:player",
      playerId,
      action: "remove",
    });
  }

  removePlayerAndBlock(playerId: string) {
    if (!confirm("Remove and block this player from rejoining?")) return;
    this.getSession().send({
      type: "curator:player",
      playerId,
      action: "block",
    });
  }

  startRoleSelection() {
    this.getSession().send({ type: "curator:start-role-selection" });
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  stopPlaying() {
    if (!this.playerId) return;
    this.isObserver = true;
    this.selectedRole = "observer";
    this.getSession().send({ type: "player:role", role: "observer" });
  }

  stopGame() {
    this.getSession().send({ type: "curator:stop" });
  }

  resetToSetup() {
    this.getSession().send({ type: "curator:reset" });
  }

  async closeLobby() {
    try {
      const res = await fetch("/api/lobby", { method: "DELETE" });
      if (!res.ok) this.error = "Failed to close lobby";
      else storage.removeQuizConfig();
    } catch {
      this.error = "Failed to close lobby";
    }
  }

  openAvatarSelector() {
    this.avatarPickerOpen = true;
  }

  closeAvatarSelector() {
    this.dialogAvatarId = "";
    this.avatarPickerOpen = false;
    // WHY: docs/adr/0041-client-session-state-rules.md
    this.saveToProfile = false;
  }

  previewAvatar(av: {
    id: string;
    title: string;
    description: string;
    src: string;
  }) {
    this.dialogAvatarId = av.id;
    this.dialogAvatarSrc = av.src;
    this.dialogAvatarTitle = av.title;
    this.dialogAvatarDesc = av.description || DEFAULT_AVATAR_DESC;
  }

  async confirmAvatar() {
    this.selectedAvatarId = this.dialogAvatarId;
    this.closeAvatarSelector();
    if (this.saveToProfile) {
      await this.saveAvatarToProfile();
      this.saveToProfile = false;
    }
    if (this.playerId && this.membership === "active") {
      await this.updateAvatarOnServer();
    }
  }

  async updateAvatarOnServer() {
    const aid = this.selectedAvatarId;
    const revert = this.patchSelfPlayer({ avatar: aid });
    try {
      const res = await fetch("/api/lobby/player", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: this.playerId, avatarId: aid }),
      });
      if (!res.ok) {
        revert();
        console.error("[QuizSession] avatar update error:", res.status);
        return;
      }
      if (aid) storage.setAvatar(aid);
    } catch (err) {
      revert();
      console.error("[QuizSession] avatar update error:", err);
    }
  }

  async saveAvatarToProfile() {
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: this.selectedAvatarId }),
      });
    } catch {}
  }

  async saveEmotesToProfile(): Promise<boolean> {
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // WHY: docs/adr/0041-client-session-state-rules.md
        body: JSON.stringify({
          emotes: this.selectedEmoteIds.filter((id) =>
            this.emoteSrcMap.has(id),
          ),
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async saveNickname(newNick: string): Promise<string | null> {
    const trimmed = newNick.trim();
    const err = this.validateNickname(trimmed);
    if (err) return err;
    if (trimmed === this.nickname) return null;
    // WHY: docs/adr/0041-client-session-state-rules.md
    if (!this.playerId || this.membership !== "active") {
      this.nickname = trimmed;
      storage.setNickname(trimmed);
      return null;
    }
    const revert = this.patchSelfPlayer({ nickname: trimmed });
    try {
      const res = await fetch("/api/lobby/player", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: this.playerId, nickname: trimmed }),
      });
      if (!res.ok) {
        revert();
        const data = await res.json();
        return data.error || "Failed to update";
      }
      this.nickname = trimmed;
      storage.setNickname(trimmed);
      return null;
    } catch {
      revert();
      return "Connection error";
    }
  }

  async init(opts: {
    isLoggedIn: boolean;
    profileAvatarId: string;
    profileEmoteIds?: string[];
    playerId?: string | null;
    isCurator?: boolean;
    curatorNickname?: string;
    curatorAvatarId?: string;
  }) {
    this.lobbyClosed = false;
    this.lobbyEndedReason = null;
    this.curatorEditing = false;
    this.isCurator = !!opts.isCurator;
    this.isLoggedIn = opts.isLoggedIn;
    this.profileAvatarId = opts.profileAvatarId;
    this.profileEmoteIds = opts.profileEmoteIds;

    if (this.isCurator) {
      this.nickname = opts.curatorNickname ?? "";
      this.selectedAvatarId = opts.curatorAvatarId ?? "";
      this.playerId = opts.playerId ?? null;
      await this.connectAsCurator();
      return;
    }

    this.nickname = storage.getNickname() ?? "";
    this.selectedAvatarId = storage.getAvatar() ?? "";
    this.selectedEmoteIds = storage.getEmotes();
    // WHY: docs/adr/0041-client-session-state-rules.md
    const storedPlayerId = storage.getPlayerId();
    this.playerId = storedPlayerId ?? opts.playerId ?? null;
    if (!storedPlayerId && opts.playerId) storage.setPlayerId(opts.playerId);
    this.lobbyCode = storage.getLobbyCode() ?? this.lobbyCode;

    try {
      let stored = storage.getDeviceId();
      if (!stored) {
        stored = crypto.randomUUID();
        storage.setDeviceId(stored);
      }
      this.deviceId = stored;
    } catch {
      this.deviceId = crypto.randomUUID();
    }
    if (!this.selectedAvatarId && opts.profileAvatarId) {
      this.selectedAvatarId = opts.profileAvatarId;
    }
    // WHY: docs/adr/0041-client-session-state-rules.md
    if (opts.profileEmoteIds?.length) {
      this.selectedEmoteIds = [...opts.profileEmoteIds];
    }
    this.identityReady = true;

    try {
      const res = await fetch("/api/avatars");
      if (res.ok) {
        this.dbAvatars = await res.json();
        this.avatarGroups = buildAvatarGroups(this.dbAvatars);
      }
    } catch {
      console.warn("[QuizSession] failed to fetch avatars");
    }
    if (this._destroyed) return;

    if (this.playerId && this.nickname) {
      this.isReconnecting = true;
      await this.connect(this.nickname);
      return;
    }

    this.connectStatusStream();
  }

  async initCodeEntry() {
    this.lobbyClosed = false;
    this.lobbyEndedReason = null;
    this.curatorEditing = false;
    this.nickname = storage.getNickname() ?? "";
    this.selectedAvatarId = storage.getAvatar() ?? "";
    this.playerId = storage.getPlayerId();

    let codeFromUrl = false;
    try {
      const url = new URL(window.location.href);
      const codeParam = url.searchParams.get("code");
      if (codeParam) {
        this.lobbyCode = codeParam.trim().toLowerCase();
        codeFromUrl = true;
      }
    } catch {}

    try {
      const res = await fetch("/api/avatars");
      if (res.ok) {
        this.dbAvatars = await res.json();
        this.avatarGroups = buildAvatarGroups(this.dbAvatars);
      }
    } catch {
      console.warn("[QuizSession] failed to fetch avatars");
    }

    if (this._destroyed) return;
    if (codeFromUrl && this.lobbyCode) {
      const found = await this.validateCode();
      if (this._destroyed) return;
      if (found) {
        storage.setLobbyCode(this.lobbyCode);
        this.setPhase("lobby");
        return;
      }
    } else {
      try {
        const res = await fetch("/api/lobby");
        const data = await res.json();
        if (this._destroyed) return;
        if (res.ok && data.active) {
          this.applyLobbyMeta(data);
          this.setPhase("lobby");
          return;
        }
      } catch {}
    }

    this.connectStatusStream();
  }

  destroy() {
    this._destroyed = true;
    this.stopStatusPolling();
    if (this._joinRetryTimer !== null) {
      clearTimeout(this._joinRetryTimer);
      this._joinRetryTimer = null;
    }
    this._session?.destroy();
    this._session = null;
    this._countdownTimer?.stop();
    this._lastCallTimer?.stop();
    releaseWakeLock();
  }
}

const KEY = Symbol("quiz-session");

// WHY: docs/adr/0041-client-session-state-rules.md
export function setQuizSession(session: PlayerSessionView): PlayerSessionView {
  return setContext(KEY, session);
}

export function getQuizSession(): PlayerSessionView {
  const session = getContext<PlayerSessionView | undefined>(KEY);
  if (!session) {
    throw new Error("getQuizSession() called outside the (game)/quiz layout");
  }
  return session;
}
