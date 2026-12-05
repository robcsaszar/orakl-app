export interface Change {
  label: string;
  at: number;
  state: string;
}

interface Timeline {
  base: string;
  changes: Change[];
  at: number;
}

const HISTORY_CAP = 60;
const MERGE_MS = 1500;
const WRITE_AFTER_MS = 400;

export function createHistory(
  store: string,
  snapshot: (id: number) => string,
  restore: (id: number, state: string) => void,
) {
  const timelines = new Map<number, Timeline>();
  const version = $state({ n: 0 });

  let pending: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    if (pending === undefined) return;
    clearTimeout(pending);
    pending = undefined;
    try {
      localStorage.setItem(store, JSON.stringify([...timelines]));
    } catch {
      // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    }
  }

  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  function persist() {
    version.n++;
    clearTimeout(pending);
    pending = setTimeout(flush, WRITE_AFTER_MS);
  }

  function goTo(id: number, index: number) {
    const t = timelines.get(id);
    if (!t || index < -1 || index >= t.changes.length) return;
    t.at = index;
    restore(id, index < 0 ? t.base : (t.changes[index] as Change).state);
    persist();
  }

  return {
    snapshot,
    goTo,
    flush,
    load() {
      flush();
      timelines.clear();
      try {
        for (const [id, timeline] of JSON.parse(
          localStorage.getItem(store) ?? "[]",
        ) as [number, Timeline][]) {
          // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
          const now =
            timeline.at < 0
              ? timeline.base
              : timeline.changes[timeline.at]?.state;
          if (now === snapshot(id)) timelines.set(id, timeline);
        }
      } catch {
        // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
      }
      version.n++;
    },
    log(id: number, label: string, before: string) {
      const state = snapshot(id);
      if (state === before) return;
      const t = timelines.get(id) ?? { base: before, changes: [], at: -1 };
      timelines.set(id, t);
      t.changes.length = t.at + 1;
      const last = t.changes[t.at];
      const now = Date.now();
      if (last && last.label === label && now - last.at < MERGE_MS) {
        last.state = state;
        last.at = now;
        const prior = t.at > 0 ? (t.changes[t.at - 1] as Change).state : t.base;
        if (state === prior) {
          t.changes.pop();
          t.at--;
        }
      } else {
        t.changes.push({ label, at: now, state });
        if (t.changes.length > HISTORY_CAP)
          t.base = (t.changes.shift() as Change).state;
        t.at = t.changes.length - 1;
      }
      persist();
    },
    undo: (id: number) => goTo(id, (timelines.get(id)?.at ?? -1) - 1),
    redo: (id: number) => goTo(id, (timelines.get(id)?.at ?? -1) + 1),
    clear(id: number) {
      timelines.delete(id);
      persist();
    },
    clearAll() {
      timelines.clear();
      persist();
    },
    ids(): number[] {
      void version.n;
      return [...timelines.keys()];
    },
    of(id: number): { changes: readonly Change[]; at: number } {
      void version.n;
      const t = timelines.get(id);
      return { changes: t?.changes ?? [], at: t?.at ?? -1 };
    },
  };
}
