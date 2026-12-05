import {
  applyQuestionDisplay,
  compensateForLag,
  dispatchGameFrame,
  type GameFrameSink,
  sortPlayersByScore,
} from "@orakl/client-core";
import type {
  GameFinalScoresMessage,
  GameQuestionMessage,
  GameRoundResultMessage,
  Player,
  QuestionType,
  ServerMessage,
} from "@orakl/protocol";
import {
  createPlayerSession,
  type PlayerSession,
} from "@/lib/player-session.js";
import { preloadImage } from "@/lib/preload-image.js";

export type DisplayView =
  | "waiting"
  | "loading"
  | "question"
  | "round-results"
  | "final";

export type DisplayConnection = "live" | "reconnecting" | "lost";

export const NO_LOBBY_RETRY_MS = 15_000;
export const NO_LOBBY_MAX_RETRIES = 20;

const LINK_EXPIRED_COPY =
  "The display link expired. Open a new display link from the toolbox.";
const UNREACHABLE_COPY =
  "The quiz is not reachable right now. Reload to try again.";

function endedCopy(reason: string | undefined): string {
  if (reason === "no_lobby") return "The quiz is not reachable right now.";
  if (reason === "moderated") return "An admin closed the quiz.";
  return "The quiz has ended.";
}

export interface DisplaySessionOptions {
  mock: boolean;
  displayToken: string;
  createSession?: typeof createPlayerSession;
  fetchImpl?: typeof fetch;
}

export interface MockDisplayState {
  view: DisplayView;
  question: GameQuestionMessage | null;
  timerDuration: number;
  answerRevealed: boolean;
  correctAnswerId: string;
  playerAnswerMap: Record<string, string>;
  answeredPlayerIds: Set<string>;
  players: Player[];
  postAnswerNote?: string;
  lobbyCode?: string;
}

export interface DisplaySession {
  readonly state: {
    currentView: DisplayView;
    questionType: QuestionType;
    currentQuestion: GameQuestionMessage | null;
    answers: { id: string; text: string }[];
    matchItems: { left: string[]; right: string[] } | null;
    timeRemaining: number;
    timerDuration: number;
    totalQuestions: number;
    currentQuestionIndex: number;
    correctAnswerId: string;
    playerAnswerMap: Record<string, string>;
    answerRevealed: boolean;
    // WHY: docs/adr/0041-client-session-state-rules.md
    postAnswerNote?: string;
    players: Player[];
    answeredPlayerIds: Set<string>;
    // WHY: docs/adr/0041-client-session-state-rules.md
    answeredCount: number;
    sortedPlayers: Player[];
    roleSelectionActive: boolean;
    roleSelectionTimeRemaining: number;
    quizName: string;
    description: string;
    initError: string | null;
    isIntermission: boolean;
    lobbyEnded: boolean;
    endedMessage: string;
    connection: DisplayConnection;
    lobbyCode: string | null;
  };
  applyMockState(mock: MockDisplayState): void;
  connect(): Promise<void>;
  destroy(): void;
}

// WHY: docs/adr/0041-client-session-state-rules.md
function lobbyCodeFromToken(token: string): string | null {
  try {
    const payload = token.split(".")[0] ?? "";
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(atob(b64)) as { lobbyCode?: unknown };
    return typeof parsed.lobbyCode === "string" ? parsed.lobbyCode : null;
  } catch {
    return null;
  }
}

export function createDisplaySession(
  options: DisplaySessionOptions,
): DisplaySession {
  const {
    mock,
    displayToken,
    createSession = createPlayerSession,
    fetchImpl = fetch,
  } = options;

  const state = $state<DisplaySession["state"]>({
    currentView: "waiting",
    questionType: "text_choice",
    currentQuestion: null,
    answers: [],
    matchItems: null,
    timeRemaining: 0,
    timerDuration: 30,
    totalQuestions: 10,
    currentQuestionIndex: 0,
    correctAnswerId: "",
    playerAnswerMap: {},
    answerRevealed: false,
    postAnswerNote: undefined,
    players: [],
    answeredPlayerIds: new Set<string>(),
    answeredCount: 0,
    sortedPlayers: [],
    roleSelectionActive: false,
    roleSelectionTimeRemaining: 0,
    quizName: "",
    description: "",
    initError: null,
    isIntermission: false,
    lobbyEnded: false,
    endedMessage: "",
    connection: "live",
    lobbyCode: mock ? null : lobbyCodeFromToken(displayToken),
  });

  let session: PlayerSession | null = null;
  let frameSeen = false;
  let noLobbyTimer: ReturnType<typeof setInterval> | null = null;
  // WHY: docs/adr/0041-client-session-state-rules.md
  let pendingReset: ReturnType<typeof setTimeout> | null = null;
  let socketToken: string | null = null;

  function stopNoLobbyRetry() {
    if (noLobbyTimer) clearInterval(noLobbyTimer);
    noLobbyTimer = null;
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  function startNoLobbyRetry() {
    if (noLobbyTimer) return;
    let attempts = 0;
    noLobbyTimer = setInterval(() => {
      attempts++;
      if (socketToken) connectGameSocket(socketToken);
      if (attempts >= NO_LOBBY_MAX_RETRIES) stopNoLobbyRetry();
    }, NO_LOBBY_RETRY_MS);
  }

  function cancelPendingReset() {
    if (pendingReset) clearTimeout(pendingReset);
    pendingReset = null;
  }

  function setAnswered(ids: Set<string>, count = ids.size) {
    state.answeredPlayerIds = ids;
    state.answeredCount = count;
  }

  function updateSortedPlayers() {
    state.sortedPlayers = sortPlayersByScore(state.players);
  }

  function showQuestion(msg: GameQuestionMessage) {
    state.currentView = "question";
    state.isIntermission = false;
    state.currentQuestion = msg;
    const ctx = {
      questionType: "text_choice" as QuestionType,
      answers: [] as { id: string; text: string }[],
      matchItems: null as { left: string[]; right: string[] } | null,
      currentQuestionIndex: 0,
      totalQuestions: 0,
    };
    applyQuestionDisplay(ctx, msg);
    state.questionType = ctx.questionType;
    state.answers = ctx.answers;
    state.matchItems = ctx.matchItems;
    state.currentQuestionIndex = ctx.currentQuestionIndex;
    setAnswered(new Set(), msg.answeredCount ?? 0);
    state.timeRemaining = compensateForLag(msg.timeRemaining, msg.serverTs);
    state.answerRevealed = false;
    state.correctAnswerId = "";
    state.postAnswerNote = undefined;
  }

  function showRoundResult(msg: GameRoundResultMessage) {
    state.correctAnswerId = msg.correctAnswerId;
    state.playerAnswerMap = msg.playerAnswers || {};
    state.answerRevealed = true;
    state.postAnswerNote = msg.postAnswerNote;
    state.players = msg.players;
    setAnswered(new Set(Object.keys(state.playerAnswerMap)));
    updateSortedPlayers();
  }

  function showFinalScores(msg: GameFinalScoresMessage) {
    state.players = msg.players;
    updateSortedPlayers();
    // WHY: docs/adr/0041-client-session-state-rules.md
    state.isIntermission = false;
    state.currentView = "final";
  }

  const sink: GameFrameSink = {
    onGameStart(msg) {
      state.timerDuration = msg.timerDuration;
      state.totalQuestions = msg.totalQuestions;
    },
    onLobbyUpdate(msg) {
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (!frameSeen && state.currentView !== "waiting" && !pendingReset) {
        pendingReset = setTimeout(() => {
          pendingReset = null;
          state.currentView = "waiting";
          state.currentQuestion = null;
          state.answerRevealed = false;
          state.isIntermission = false;
        }, 0);
      }
      state.players = [...(msg.players || [])];
      // WHY: docs/adr/0041-client-session-state-rules.md
      if (msg.quizName !== undefined) {
        state.quizName = msg.quizName;
        // WHY: docs/adr/0041-client-session-state-rules.md
        state.description = msg.description ?? "";
      }
    },
    onLobbyReset() {
      state.currentView = "waiting";
      state.currentQuestion = null;
      state.isIntermission = false;
      state.answerRevealed = false;
      state.roleSelectionActive = false;
    },
    onQuestion(msg) {
      showQuestion(msg);
    },
    onTick(msg) {
      if (state.isIntermission) return;
      state.timeRemaining = compensateForLag(msg.timeRemaining, msg.serverTs);
    },
    onIntermission() {
      state.isIntermission = true;
    },
    onResume() {
      state.isIntermission = false;
    },
    onLobbyEnded(msg) {
      state.lobbyEnded = true;
      state.endedMessage = endedCopy(msg.reason);
      if (msg.reason === "no_lobby") {
        // WHY: docs/adr/0041-client-session-state-rules.md
        session?.destroy();
        session = null;
        startNoLobbyRetry();
        return;
      }
      // WHY: docs/adr/0041-client-session-state-rules.md
      stopNoLobbyRetry();
      session?.destroy();
      session = null;
    },
    onPlayerAnswered(msg) {
      setAnswered(
        new Set([...state.answeredPlayerIds, msg.playerId]),
        msg.answeredCount,
      );
    },
    onPlayerUnanswered(msg) {
      const ids = new Set(state.answeredPlayerIds);
      ids.delete(msg.playerId);
      setAnswered(ids, msg.answeredCount);
    },
    onRoundResult(msg) {
      showRoundResult(msg);
      preloadImage(msg.nextMediaUrl);
    },
    onFinalScores(msg) {
      showFinalScores(msg);
    },
    onRoleSelectionStart(msg) {
      state.roleSelectionActive = true;
      state.roleSelectionTimeRemaining = msg.timeRemaining;
      state.players = msg.players;
    },
    onRoleSelectionUpdate(msg) {
      state.roleSelectionTimeRemaining = msg.timeRemaining;
      state.players = msg.players;
    },
    onRoleSelectionLocked(msg) {
      state.roleSelectionActive = false;
      state.players = msg.players;
    },
    onPlayerRemoved(msg) {
      state.players = state.players.filter((p) => p.id !== msg.playerId);
      updateSortedPlayers();
    },
    onSessionToken(msg) {
      if (msg.token) socketToken = msg.token;
    },
  };

  function handleMessage(msg: ServerMessage) {
    if (state.lobbyEnded && session && msg.type !== "lobby:ended") {
      stopNoLobbyRetry();
      state.lobbyEnded = false;
    }
    if (msg.type.startsWith("game:")) cancelPendingReset();
    dispatchGameFrame(msg, sink);
    frameSeen = true;
  }

  function connectGameSocket(token: string) {
    session?.destroy();
    socketToken = token;
    frameSeen = false;
    // WHY: docs/adr/0041-client-session-state-rules.md
    session = createSession(
      {
        onMessage: (msg) => handleMessage(msg as ServerMessage),
        onStatus(status) {
          if (status === "reconnecting") {
            state.connection = "reconnecting";
          } else if (status === "open") {
            frameSeen = false;
            if (state.connection === "reconnecting") state.connection = "live";
          }
        },
        onFatal(info) {
          // WHY: docs/adr/0041-client-session-state-rules.md
          stopNoLobbyRetry();
          state.lobbyEnded = false;
          state.connection = "lost";
          state.initError =
            info.code === 1008 ? LINK_EXPIRED_COPY : UNREACHABLE_COPY;
        },
      },
      { getAuthToken: () => token, lobbyCode: () => lobbyCodeFromToken(token) },
    );
    session.connect();
  }

  return {
    state,

    async connect() {
      if (mock) return;

      if (!displayToken) {
        state.initError = "No display token provided";
        return;
      }

      try {
        const res = await fetchImpl("/api/game", {
          headers: { Authorization: `Bearer ${displayToken}` },
        });
        if (!res.ok) {
          state.initError = "Unable to connect to the game";
          return;
        }
        const data = await res.json();

        if (data.active) {
          state.players = data.players || [];
          state.quizName = data.quizName || "";
          state.description = data.description || "";

          if (data.phase === "final_scores") {
            state.currentView = "final";
            updateSortedPlayers();
          } else {
            state.currentView = "loading";
          }
        }

        connectGameSocket(displayToken);
      } catch {
        state.initError = "Unable to connect to the game";
      }
    },

    applyMockState(mock: MockDisplayState) {
      state.currentView = mock.view;
      if (mock.question && mock.view === "question") {
        showQuestion(mock.question);
        state.timerDuration = mock.timerDuration;
      }
      state.answerRevealed = mock.answerRevealed;
      state.correctAnswerId = mock.correctAnswerId;
      state.postAnswerNote = mock.postAnswerNote;
      state.playerAnswerMap = mock.playerAnswerMap;
      setAnswered(mock.answeredPlayerIds);
      state.players = mock.players;
      if (mock.lobbyCode !== undefined) state.lobbyCode = mock.lobbyCode;
      updateSortedPlayers();
    },

    destroy() {
      stopNoLobbyRetry();
      cancelPendingReset();
      session?.destroy();
      session = null;
    },
  };
}
