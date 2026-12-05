import type { QuestionRating } from "@orakl/protocol";

export interface RatingState {
  questionId: string | null;
  pending: QuestionRating | null;
  queued: QuestionRating | null;
  // WHY: docs/adr/0041-client-session-state-rules.md
  result: { rating: QuestionRating; ok: boolean; seq: number } | null;
}

export const RATING_ERROR_MS = 2000;

export function ratingFor(questionId: string): RatingState {
  return { questionId, pending: null, queued: null, result: null };
}

// WHY: docs/adr/0041-client-session-state-rules.md
export function tapRating(
  state: RatingState,
  rating: QuestionRating,
): { state: RatingState; send: QuestionRating | null } {
  if (state.pending) {
    return { state: { ...state, queued: rating }, send: null };
  }
  if (state.result?.ok && state.result.rating === rating) {
    return { state, send: null };
  }
  return { state: { ...state, pending: rating }, send: rating };
}

export function clearRating(state: RatingState): RatingState {
  return { ...state, pending: null, queued: null };
}

// WHY: docs/adr/0041-client-session-state-rules.md
export function ackRating(
  state: RatingState,
  questionId: string,
  ok: boolean,
): { state: RatingState; send: QuestionRating | null } {
  if (questionId !== state.questionId || !state.pending) {
    return { state, send: null };
  }
  const result = {
    rating: state.pending,
    ok,
    seq: (state.result?.seq ?? 0) + 1,
  };
  const queued = state.queued;
  if (queued && !(ok && queued === result.rating)) {
    return {
      state: { ...state, pending: queued, queued: null, result },
      send: queued,
    };
  }
  return {
    state: { ...state, pending: null, queued: null, result },
    send: null,
  };
}
