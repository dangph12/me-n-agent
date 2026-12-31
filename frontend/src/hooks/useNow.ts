import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;

let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  timer ??= setInterval(() => {
    now = Date.now();
    for (const notify of listeners) notify();
  }, TICK_MS);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}

function getSnapshot(): number {
  // Without a running timer the stored value may be old, for example after the page sat idle.
  if (!timer && Date.now() - now > TICK_MS) now = Date.now();
  return now;
}

/** Current time shared by every countdown on screen, refreshed twice a minute by one timer. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot);
}
