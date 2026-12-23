/**
 * Journey Enhanced Board (Beta) milestones (#376): rotation flourish at Earth,
 * win celebration, and which synthesized cue/haptic each beat plays.
 * Pure; presentation only, reads GameState snapshots, never mutates.
 */
import type { GameState } from "../core/types";
import type { BoardDeltas } from "./boardDeltas";

export const EARTH_NODE_ID = "earth";

/** A player finished a full loop between two snapshots (circuitsCompleted rose). */
export function completedRotation(
  before: GameState,
  after: GameState,
): { playerId: string; rotation: number } | null {
  for (const a of after.players) {
    const b = before.players.find((p) => p.id === a.id);
    if (b && a.circuitsCompleted > b.circuitsCompleted) {
      return { playerId: a.id, rotation: a.circuitsCompleted };
    }
  }
  return null;
}

/** Winner id if this transition ended the game with a winner, else null. */
export function gameWon(before: GameState, after: GameState): string | null {
  if (before.phase === "game_over" || after.phase !== "game_over") return null;
  return after.winnerId;
}

export interface MilestonePlan {
  /**
   * animated: timed particles/ripple; static: highlight only (reduced motion /
   * Instant); none: nothing.
   */
  mode: "animated" | "static" | "none";
  /** Speed-scaled animation length (0 when static). */
  ms: number;
  /** Celebration particles (0 when static). */
  particles: number;
  /** How long a static highlight stays (fixed; not an animation). */
  staticHoldMs: number;
}

export const FLOURISH_BASE_MS = 1100;
export const CELEBRATE_BASE_MS = 2400;
export const STATIC_HOLD_MS = 1600;
const FLOURISH_PARTICLES = 0;
const CELEBRATE_PARTICLES = 28;

function plan(
  baseMs: number,
  particles: number,
  animMs: (n: number) => number,
  reducedMotion: boolean,
  instant: boolean,
): MilestonePlan {
  const ms = animMs(baseMs);
  if (reducedMotion || instant || ms <= 0) {
    return { mode: "static", ms: 0, particles: 0, staticHoldMs: STATIC_HOLD_MS };
  }
  return { mode: "animated", ms, particles, staticHoldMs: 0 };
}

export function flourishPlan(
  animMs: (n: number) => number,
  reducedMotion: boolean,
  instant: boolean,
): MilestonePlan {
  return plan(FLOURISH_BASE_MS, FLOURISH_PARTICLES, animMs, reducedMotion, instant);
}

export function celebrationPlan(
  animMs: (n: number) => number,
  reducedMotion: boolean,
  instant: boolean,
): MilestonePlan {
  return plan(CELEBRATE_BASE_MS, CELEBRATE_PARTICLES, animMs, reducedMotion, instant);
}

// —— Journey cues ——

export type JourneyCueName =
  | "whoosh"
  | "diceSettle"
  | "chipGain"
  | "chipLoss"
  | "monopolySting"
  | "rotationChime";

export type JourneyHaptic = "hop" | "claim" | "clash" | "win" | undefined;

/** Haptic that rides along with each Journey cue (reuses existing patterns). */
export const JOURNEY_CUE_HAPTIC: Record<JourneyCueName, JourneyHaptic> = {
  whoosh: undefined,
  diceSettle: "hop",
  chipGain: undefined,
  chipLoss: undefined,
  monopolySting: "claim",
  rotationChime: "claim",
};

/**
 * Cues for the chips/reactions of one delta beat, for the human seat only
 * (an all-AI table stays quiet). Monopoly wins over plain gain/loss.
 */
export function deltaCues(
  d: BoardDeltas,
  when: "depart" | "arrive",
  humanId: string | null,
): JourneyCueName[] {
  const out: JourneyCueName[] = [];
  if (when === "arrive" && d.reactions.some((r) => r.kind === "monopoly" && r.ownerId === humanId)) {
    out.push("monopolySting");
  }
  if (!humanId) return out;
  const mine = d.chips.filter(
    (c) => c.when === when && c.playerId === humanId && c.resource === "money" && c.amount !== 0,
  );
  const net = mine.reduce((s, c) => s + c.amount, 0);
  if (mine.length && !out.length) out.push(net > 0 ? "chipGain" : "chipLoss");
  return out;
}
