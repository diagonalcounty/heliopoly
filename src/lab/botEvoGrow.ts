// Mid-grow bookkeeping for the Bot Evolution growing connector arm (#367).
// renderBotEvo() rebuilds the DOM, so each active grow is tracked by start
// time + arm mask and re-applied with a negative animation-delay so it
// continues from its exact position. Pure state; main.ts owns the DOM.

/** Spark-arrival delay before the arm starts growing (ms). */
export const BOTEVO_GROW_DELAY_MS = 200;
/** Grow duration after the delay (ms). */
export const BOTEVO_GROW_MS = 800;
export const BOTEVO_GROW_TOTAL_MS = BOTEVO_GROW_DELAY_MS + BOTEVO_GROW_MS;

/** Gold ring outlasts the grow by this much (ms). */
export const BOTEVO_RING_TAIL_MS = 80;
/** Full gold-ring window: delay + grow + tail (1080 ms). */
export const BOTEVO_RING_TOTAL_MS = BOTEVO_GROW_TOTAL_MS + BOTEVO_RING_TAIL_MS;

export interface BotEvoGrowEntry {
  start: number;
  mask: number;
}

export interface BotEvoGrowState {
  /** Active grows keyed by queue index. */
  queue: Map<number, BotEvoGrowEntry>;
  /** Active grow of the falling bot, tied to its spawnSeq. */
  falling: { seq: number; start: number; mask: number } | null;
  /** spawnSeq seen at the last render (-1 = none yet). */
  seenSeq: number;
  /** Gold-ring windows per queue index (independent of the 1000 ms grow). */
  ringQueue: Map<number, { start: number }>;
  /** Ring carried onto a promoted falling bot, tied to its spawnSeq. */
  ringFalling: { seq: number; start: number } | null;
}

export function newBotEvoGrowState(): BotEvoGrowState {
  return {
    queue: new Map(),
    falling: null,
    seenSeq: -1,
    ringQueue: new Map(),
    ringFalling: null,
  };
}

export function clearBotEvoGrow(s: BotEvoGrowState): void {
  s.queue.clear();
  s.falling = null;
  s.seenSeq = -1;
  s.ringQueue.clear();
  s.ringFalling = null;
}

/** True while a ring that began at `start` should still be drawn (1080 ms). */
export function botEvoRingActive(
  e: { start: number } | null | undefined,
  now: number,
): boolean {
  if (!e) return false;
  const elapsed = now - e.start;
  return elapsed >= 0 && elapsed < BOTEVO_RING_TOTAL_MS;
}

/** Begin the ring window for a queue slot (call alongside the grow start). */
export function startBotEvoQueueRing(
  s: BotEvoGrowState,
  index: number,
  now: number,
): void {
  s.ringQueue.set(index, { start: now });
}

export function botEvoGrowActive(
  e: { start: number } | null | undefined,
  now: number,
): boolean {
  if (!e) return false;
  const elapsed = now - e.start;
  return elapsed >= 0 && elapsed < BOTEVO_GROW_TOTAL_MS;
}

/** animation-delay (ms) that resumes a grow `now - start` ms in. */
export function botEvoGrowResumeDelay(start: number, now: number): number {
  return BOTEVO_GROW_DELAY_MS - Math.max(0, now - start);
}

export function startBotEvoQueueGrow(
  s: BotEvoGrowState,
  index: number,
  mask: number,
  now: number,
): void {
  if (mask) s.queue.set(index, { start: now, mask });
}

export function startBotEvoFallingGrow(
  s: BotEvoGrowState,
  seq: number,
  mask: number,
  now: number,
): void {
  if (mask) s.falling = { seq, start: now, mask };
}

/**
 * Call on every render with the current spawnSeq. When it advances by one the
 * queue shifted: the falling grow is dropped immediately (never leaks onto the
 * next bot), queue entries move down one, and a still-growing index 0 is
 * promoted to the new falling bot. Any other jump (new game) clears all.
 */
export function syncBotEvoGrow(
  s: BotEvoGrowState,
  spawnSeq: number,
  now: number,
): void {
  if (s.seenSeq === spawnSeq) return;
  const prev = s.seenSeq;
  s.seenSeq = spawnSeq;
  if (prev < 0) return;
  s.falling = null;
  s.ringFalling = null;
  if (spawnSeq !== prev + 1) {
    s.queue.clear();
    s.ringQueue.clear();
    return;
  }
  const nextRing = new Map<number, { start: number }>();
  for (const [i, e] of s.ringQueue) {
    if (!botEvoRingActive(e, now)) continue;
    if (i === 0) s.ringFalling = { seq: spawnSeq, start: e.start };
    else nextRing.set(i - 1, e);
  }
  s.ringQueue = nextRing;
  const next = new Map<number, BotEvoGrowEntry>();
  for (const [i, e] of s.queue) {
    if (!botEvoGrowActive(e, now)) continue;
    if (i === 0) s.falling = { seq: spawnSeq, start: e.start, mask: e.mask };
    else next.set(i - 1, e);
  }
  s.queue = next;
}
