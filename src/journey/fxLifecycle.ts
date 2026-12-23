/**
 * Delta chip / reaction lifecycle rules (#374), kept pure so they are unit
 * testable without a DOM. Presentation only.
 *
 * - Timed (non-Instant) effects always live out their own TTL: a new action
 *   starting never cuts them short.
 * - Instant-held effects (no TTL) are dropped when the next action starts.
 * - Everything drops on Enhanced toggle-off / New Game / restart.
 * - Effects that would play under a blocking clerk / duel card are deferred
 *   and fired when the card dismisses; reset cancels anything still pending.
 */

export interface FxLedger<K> {
  add(key: K, held: boolean): void;
  /** Timer expiry: drop these keys. */
  expire(keys: readonly K[]): void;
  /** A new action starts: returns the held keys that must be removed. */
  actionStart(): K[];
  /** Toggle-off / New Game / restart: returns every key to remove. */
  reset(): K[];
  keys(): K[];
}

export function createFxLedger<K>(): FxLedger<K> {
  let live = new Map<K, boolean>();
  return {
    add: (key, held) => void live.set(key, held),
    expire: (keys) => {
      for (const k of keys) live.delete(k);
    },
    actionStart: () => {
      const drop: K[] = [];
      for (const [k, held] of live) if (held) drop.push(k);
      for (const k of drop) live.delete(k);
      return drop;
    },
    reset: () => {
      const all = [...live.keys()];
      live = new Map();
      return all;
    },
    keys: () => [...live.keys()],
  };
}

export interface FxDeferrer {
  /** Queue an effect to fire when the blocking card dismisses. */
  defer(fn: () => void): void;
  /** Card dismissed: run queued effects in order. Returns how many ran. */
  flush(): number;
  /** Toggle-off / New Game / restart: discard without running. */
  cancel(): void;
  pending(): number;
}

export function createFxDeferrer(): FxDeferrer {
  let queue: Array<() => void> = [];
  return {
    defer: (fn) => void queue.push(fn),
    flush: () => {
      const run = queue;
      queue = [];
      for (const fn of run) fn();
      return run.length;
    },
    cancel: () => {
      queue = [];
    },
    pending: () => queue.length,
  };
}
