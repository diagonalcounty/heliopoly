/**
 * Multi-turn visual coach (#397). Replaces the v2 Turn 1 coach.
 * One sentence at a time across quarter index 0–2. No DOM.
 */
import { resolveStore, type KeyValueStore } from "./storage";

export const GUIDE_STORAGE_KEY = "heliopoly.motorWorks.guide.v1";
export const GUIDE_DISMISSED_VALUE = "dismissed";

export type GuideStep = "pick" | "watch" | "spare" | "hotfire" | "date";
export type GuideGauge = "thrust" | "flow" | "reliability" | "build";

export interface GuideCoach {
  step: GuideStep;
  sentence: string;
}

export const GUIDE_WATCH_SENTENCE =
  "Look at the motor. That move just changed how it works.";
export const GUIDE_SPARE_SENTENCE =
  "Tap a gold spare part, then yank it into the scrap bin.";
export const GUIDE_HOTFIRE_SENTENCE =
  "Moves are spent. Hot-Fire the motor on the test stand.";
export const GUIDE_DATE_SENTENCE =
  "Check the race bar. Are you ahead of SpaceX on this engine?";

export function pickMovesSentence(moves: number): string {
  return `Pick a card. You get ${moves} Moves this quarter.`;
}

export function isGuideDismissed(store?: KeyValueStore | null): boolean {
  const kv = resolveStore(store);
  if (!kv) return false;
  try {
    return kv.getItem(GUIDE_STORAGE_KEY) === GUIDE_DISMISSED_VALUE;
  } catch {
    return false;
  }
}

export function dismissGuide(store?: KeyValueStore | null): void {
  const kv = resolveStore(store);
  if (!kv) return;
  try {
    kv.setItem(GUIDE_STORAGE_KEY, GUIDE_DISMISSED_VALUE);
  } catch {
    /* quota / private mode / blocked */
  }
}

export function clearGuideDismissal(store?: KeyValueStore | null): void {
  const kv = resolveStore(store);
  if (!kv) return;
  try {
    kv.setItem(GUIDE_STORAGE_KEY, "");
  } catch {
    /* quota / private mode / blocked */
  }
}

export function guideCoach(opts: {
  dismissed: boolean;
  quarterIndex: number;
  movesLeft: number;
  movesMadeThisQuarter: number;
  awaitingDateCheck: boolean;
  quarter0SparePending: boolean;
}): GuideCoach | null {
  if (opts.dismissed) return null;
  if (opts.awaitingDateCheck) {
    return { step: "date", sentence: GUIDE_DATE_SENTENCE };
  }
  if (opts.quarterIndex < 0 || opts.quarterIndex > 2) return null;
  if (opts.movesMadeThisQuarter <= 0) {
    return { step: "pick", sentence: pickMovesSentence(opts.movesLeft) };
  }
  if (opts.movesLeft <= 0) {
    return { step: "hotfire", sentence: GUIDE_HOTFIRE_SENTENCE };
  }
  if (opts.quarterIndex === 0 && opts.quarter0SparePending) {
    return { step: "spare", sentence: GUIDE_SPARE_SENTENCE };
  }
  if (opts.movesMadeThisQuarter === 1) {
    return { step: "watch", sentence: GUIDE_WATCH_SENTENCE };
  }
  return { step: "hotfire", sentence: GUIDE_HOTFIRE_SENTENCE };
}

export function changedGuideGauge(deltas: {
  thrust: number;
  flow: number;
  reliability: number;
  build: number;
}): GuideGauge | null {
  if (deltas.thrust !== 0) return "thrust";
  if (deltas.flow !== 0) return "flow";
  if (deltas.reliability !== 0) return "reliability";
  if (deltas.build !== 0) return "build";
  return null;
}
