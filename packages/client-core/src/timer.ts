export interface CountdownTimer {
  start(duration: number): void;
  stop(): void;
  readonly running: boolean;
}

export interface TimerCallbacks {
  onTick: (timeRemaining: number) => void;
  onExpire: () => void;
}

export const COUNTDOWN_TICK_MS = 1000;

export function createCountdown(callbacks: TimerCallbacks): CountdownTimer {
  let interval: ReturnType<typeof setInterval> | null = null;
  let remaining = 0;

  function stop() {
    if (interval !== null) {
      clearInterval(interval);
      interval = null;
    }
  }

  function start(duration: number) {
    stop();
    remaining = duration;
    interval = setInterval(() => {
      remaining--;
      callbacks.onTick(remaining);
      if (remaining <= 0) {
        stop();
        callbacks.onExpire();
      }
    }, COUNTDOWN_TICK_MS);
  }

  return {
    start,
    stop,
    get running() {
      return interval !== null;
    },
  };
}
