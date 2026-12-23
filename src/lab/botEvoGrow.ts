// Mid-grow bookkeeping for the Bot Evolution growing connector arm (#367).
// renderBotEvo() rebuilds the DOM, so each active grow is tracked by start
// time + arm mask and re-applied with a negative animation-delay so it
// continues from its exact position. Pure state; main.ts owns the DOM.

/**
 * #369 three-beat choreography. Beat 1 (0..IMPACT): spark arcs in, the target
 * slot stays calm. Beat 2 (IMPACT..GROW_TOTAL): impact burst, staging pop and
 * the arm sprouts. The ring/staging settles over RING_TAIL after the sprout.
 */
/** Spark-arrival (impact) time; nothing shows on the target before it (ms). */
export const BOTEVO_IMPACT_MS = 240;
/** Back-compat alias: the arm starts growing at impact. */
export const BOTEVO_GROW_DELAY_MS = BOTEVO_IMPACT_MS;
/** Arm sprout duration after impact (ms). */
export const BOTEVO_GROW_MS = 400;
export const BOTEVO_GROW_TOTAL_MS = BOTEVO_GROW_DELAY_MS + BOTEVO_GROW_MS;

/** Staging pop / ring outlasts the sprout by this much (ms). */
export const BOTEVO_RING_TAIL_MS = 160;
/** Full window from spark launch to ring/staging end (800 ms). */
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
  /** Gold-ring windows per queue index (independent of the grow). */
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

/** True once the spark has arrived (elapsed >= impact) for an entry. */
export function botEvoImpacted(
  e: { start: number } | null | undefined,
  now: number,
): boolean {
  return !!e && now - e.start >= BOTEVO_IMPACT_MS;
}

/** True until the whole window (arc + sprout + tail) has expired. */
export function botEvoRingLive(
  e: { start: number } | null | undefined,
  now: number,
): boolean {
  if (!e) return false;
  const elapsed = now - e.start;
  return elapsed >= 0 && elapsed < BOTEVO_RING_TOTAL_MS;
}

/** True while the ring/staging should be drawn: after impact, before expiry. */
export function botEvoRingActive(
  e: { start: number } | null | undefined,
  now: number,
): boolean {
  return botEvoRingLive(e, now) && botEvoImpacted(e, now);
}

/** animation-delay (ms) that resumes the ring/staging pop `now - start` in. */
export function botEvoRingResumeDelay(start: number, now: number): number {
  return BOTEVO_IMPACT_MS - Math.max(0, now - start);
}

/** Begin the ring window for the falling bot (tied to its spawnSeq). */
export function startBotEvoFallingRing(
  s: BotEvoGrowState,
  seq: number,
  now: number,
): void {
  s.ringFalling = { seq, start: now };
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
    if (!botEvoRingLive(e, now)) continue;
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
