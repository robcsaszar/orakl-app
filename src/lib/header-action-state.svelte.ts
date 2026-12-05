// WHY: docs/adr/0041-client-session-state-rules.md
export function registerHeaderActions<T extends Record<string, unknown>>(
  slot: { actions: T },
  actions: Partial<T>,
): () => void {
  Object.assign(slot.actions, actions);
  return () => {
    for (const key of Object.keys(actions) as (keyof T)[]) {
      if (slot.actions[key] === actions[key])
        slot.actions[key] = null as T[keyof T];
    }
  };
}

export type HeaderActionKey =
  | "endLobby"
  | "leaveLobby"
  | "exitQuiz"
  | "endRound";

// WHY: docs/adr/0041-client-session-state-rules.md
export const headerActionState = $state({
  phase: null as string | null,
  actions: {
    endLobby: null,
    leaveLobby: null,
    exitQuiz: null,
    endRound: null,
  } as Record<HeaderActionKey, (() => void) | null>,
});
