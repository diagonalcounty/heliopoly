/**
 * Journey Enhanced Board (Beta) ledger event / auction / Gravity Duel framing (#379).
 * Pure target selection + timing, built on the #372 beat API (cameraBeats.ts).
 * No DOM, no canvas, no game state: presentation only.
 */
import { type Camera, ZOOM_MAX, ZOOM_MIN, clampCamera, overviewCamera } from "./camera";
import {
  type BeatSpeed,
  type BeatViewport,
  type Point,
  OVERVIEW_MS,
  ROUTE_MS,
  followZoom,
  frameRoute,
  shouldFollow,
} from "./cameraBeats";

export type FrameKind = "ledger" | "auction" | "duel";

export interface FrameInput {
  kind: FrameKind;
  /**
   * Board-space points to frame: ledger = affected body / rocket; auction =
   * the claim's body; duel = both rockets.
   */
  points: Point[];
  /** Active seat is human (AI-turn rule, see shouldFollow). */
  activePlayerIsHuman: boolean;
  /** Human must choose now (auction bid, duel stance): board must be settled. */
  humanDecision: boolean;
  speed: BeatSpeed;
  viewport: BeatViewport;
  reducedMotion: boolean;
  /** Player panned/zoomed by hand: auto framing pauses (decisions still settle). */
  manualPaused: boolean;
  animMs: (baseMs: number) => number;
}

export interface FramePlan {
  /** Camera to glide to; null = leave the camera exactly where it is. */
  target: Camera | null;
  /** Glide duration (scaled by animMs; 0 = cut). */
  durationMs: number;
}

export const FRAME_MS = ROUTE_MS;
/** Extra margin around a multi-point (duel) box, as in #372 route framing. */
export { OVERVIEW_MS };

/** Camera framing `points`: one body = follow zoom on it; several = their bounds, never tighter than follow zoom. */
export function frameTarget(points: Point[], v: BeatViewport): Camera {
  if (points.length === 0) return overviewCamera(v.w, v.h);
  const zoomCap = followZoom(v);
  const single = points.every(
    (p) => Math.abs(p.x - points[0]!.x) < 1 && Math.abs(p.y - points[0]!.y) < 1,
  );
  if (single) {
    return clampCamera({ zoom: zoomCap, cx: points[0]!.x, cy: points[0]!.y }, v.w, v.h);
  }
  const fit = frameRoute(points, v);
  const zoom = Math.min(zoomCap, Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, fit.zoom)));
  return clampCamera({ zoom, cx: fit.cx, cy: fit.cy }, v.w, v.h);
}

/**
 * Plan the framing for a ledger card, auction card or duel.
 * - Instant never frames; a human decision still gets a settled overview cut.
 * - AI turns frame at Slow/Normal only (#372 locked rule).
 * - Human decisions ignore a manual pan so the board is settled (#372 snap-back).
 * - Reduced motion: cut (duration 0).
 */
export function planEventFrame(i: FrameInput): FramePlan {
  const { viewport: v } = i;
  const settle = (): FramePlan => ({
    target: overviewCamera(v.w, v.h),
    durationMs: i.reducedMotion ? 0 : i.animMs(OVERVIEW_MS),
  });
  const follows = shouldFollow(i.activePlayerIsHuman, i.speed);
  if (!follows || i.points.length === 0) {
    return i.humanDecision ? settle() : { target: null, durationMs: 0 };
  }
  if (i.manualPaused && !i.humanDecision) return { target: null, durationMs: 0 };
  return {
    target: frameTarget(i.points, v),
    durationMs: i.reducedMotion ? 0 : i.animMs(FRAME_MS),
  };
}

/** Dismiss: ease back to overview (cut under reduced motion / Instant). */
export function planRelease(
  v: BeatViewport,
  animMs: (baseMs: number) => number,
  reducedMotion: boolean,
): FramePlan {
  return {
    target: overviewCamera(v.w, v.h),
    durationMs: reducedMotion ? 0 : animMs(OVERVIEW_MS),
  };
}

// ---------------------------------------------------------------------------
// Gravity Duel clash
// ---------------------------------------------------------------------------

export const CLASH_FLASH_BASE_MS = 420;
export const CLASH_SHAKE_BASE_MS = 360;

export interface ClashPlan {
  /** Show the flash at all (Instant shows the end state only). */
  flash: boolean;
  flashMs: number;
  /** Shake the board stage (never under reduced motion / Instant). */
  shake: boolean;
  shakeMs: number;
  /** Show the loser on the duel space first, then shoved back (visual only). */
  shove: boolean;
}

export function planClash(
  animMs: (baseMs: number) => number,
  reducedMotion: boolean,
  instant: boolean,
): ClashPlan {
  if (instant) return { flash: false, flashMs: 0, shake: false, shakeMs: 0, shove: false };
  return {
    flash: true,
    flashMs: reducedMotion ? animMs(140) : animMs(CLASH_FLASH_BASE_MS),
    shake: !reducedMotion,
    shakeMs: reducedMotion ? 0 : animMs(CLASH_SHAKE_BASE_MS),
    shove: true,
  };
}

/**
 * Space the loser is drawn on until the shove lands: the duel space, but only
 * when the engine really moved them (final positions always come from state).
 */
export function shoveFromNode(
  duelNodeId: string | null | undefined,
  loserFinalNodeId: string | null | undefined,
): string | null {
  if (!duelNodeId || !loserFinalNodeId) return null;
  return duelNodeId === loserFinalNodeId ? null : duelNodeId;
}
