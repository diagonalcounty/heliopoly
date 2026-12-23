/**
 * Journey Enhanced Board (Beta) turn spotlight, handoff banner, vignette,
 * AI pacing and waiting bob (#375). Pure planning only: no DOM, no game
 * state, no RNG. Classic never calls into this module.
 */

export type SpotSpeed = "slow" | "normal" | "fast" | "instant";
type AnimMs = (baseMs: number) => number;

/** Handoff banner hold at Normal, before animMs scaling. */
export const HANDOFF_BASE_MS = 700;
/** Fade in/out of banner and vignette (opacity only; never moves). */
export const FADE_BASE_MS = 140;
/** Alpha for rockets that are not on turn: slightly dim, still readable. */
export const INACTIVE_ALPHA = 0.7;
export const BOB_PERIOD_MS = 1600;
export const BOB_AMPLITUDE = 2.5;
/** Fast compresses the pause between AI actions on top of animMs. */
export const AI_FAST_PAUSE_FACTOR = 0.5;

export interface HandoffInput {
  speed: SpotSpeed;
  reducedMotion: boolean;
  animMs: AnimMs;
  /** Same seat already announced (render repeats within a turn). */
  alreadyAnnounced: boolean;
  /** Seat is eliminated / game over: nothing to announce. */
  skipSeat: boolean;
}

export interface HandoffPlan {
  show: boolean;
  /** Total time on screen (includes the fades; never awaited by game flow). */
  holdMs: number;
  fadeMs: number;
}

const NONE: HandoffPlan = { show: false, holdMs: 0, fadeMs: 0 };

/** ~700 ms at Normal; skipped at Fast/Instant. Reduced motion: short static fade. */
export function planHandoff(i: HandoffInput): HandoffPlan {
  if (i.alreadyAnnounced || i.skipSeat) return NONE;
  if (i.speed === "fast" || i.speed === "instant") return NONE;
  const hold = i.animMs(HANDOFF_BASE_MS);
  if (hold <= 0) return NONE;
  return { show: true, holdMs: hold, fadeMs: Math.min(i.animMs(FADE_BASE_MS), Math.floor(hold / 3)) };
}

export function handoffText(title: string): string {
  return `${title}'s turn`;
}

/** Key identifying one seat's turn so the banner fires once per handoff. */
export function turnKey(gameTurn: number, playerId: string): string {
  return `${gameTurn}:${playerId}`;
}

// ---------------------------------------------------------------------------
// Spotlight / dim
// ---------------------------------------------------------------------------

export interface RocketLook {
  alpha: number;
  spotlight: boolean;
  /** Reduced motion draws a crisp static ring instead of a soft glow. */
  staticRing: boolean;
}

export function rocketLook(
  playerId: string,
  activeId: string | null,
  reducedMotion: boolean,
): RocketLook {
  if (activeId === null) return { alpha: 1, spotlight: false, staticRing: false };
  const active = playerId === activeId;
  return {
    alpha: active ? 1 : INACTIVE_ALPHA,
    spotlight: active,
    staticRing: reducedMotion,
  };
}

/** Spotlight under the active rocket. Canvas only; labels/halos are drawn elsewhere. */
export function drawSpotlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  staticRing: boolean,
): void {
  ctx.save();
  if (!staticRing) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, "rgba(255,255,255,0.28)");
    g.addColorStop(0.45, color + "55");
    g.addColorStop(1, color + "00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 2.5;
  ctx.setLineDash(staticRing ? [] : [5, 4]);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Vignette
// ---------------------------------------------------------------------------

export interface VignetteInput {
  enabled: boolean;
  duelOpen: boolean;
  announceOpen: boolean;
  auctionOpen: boolean;
}

/** Only during duel, ledger card and auction. */
export function vignetteVisible(i: VignetteInput): boolean {
  return i.enabled && (i.duelOpen || i.announceOpen || i.auctionOpen);
}

// ---------------------------------------------------------------------------
// AI pacing
// ---------------------------------------------------------------------------

/**
 * Base ms (pre-animMs) to pause between AI actions. Normal/Slow equal Classic
 * so an AI turn is never longer; Fast halves it; Instant is 0 via animMs.
 */
export function aiPauseBaseMs(speed: SpotSpeed, baseMs: number): number {
  return speed === "fast" ? Math.round(baseMs * AI_FAST_PAUSE_FACTOR) : baseMs;
}

// ---------------------------------------------------------------------------
// Waiting bob
// ---------------------------------------------------------------------------

export interface BobInput {
  enabled: boolean;
  humanActive: boolean;
  awaitingRoll: boolean;
  busy: boolean;
  reducedMotion: boolean;
  speed: SpotSpeed;
}

export function bobActive(i: BobInput): boolean {
  return (
    i.enabled &&
    i.humanActive &&
    i.awaitingRoll &&
    !i.busy &&
    !i.reducedMotion &&
    i.speed !== "instant"
  );
}

/** Vertical offset in board px at time `tMs` (gentle sine, amplitude BOB_AMPLITUDE). */
export function bobOffset(tMs: number): number {
  return Math.sin((tMs / BOB_PERIOD_MS) * Math.PI * 2) * BOB_AMPLITUDE;
}
