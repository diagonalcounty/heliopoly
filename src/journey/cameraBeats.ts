/**
 * Journey Enhanced Board (Beta) camera choreography (#372).
 * Pure beat/target state machine: no DOM, no canvas, no game state.
 * The renderer asks `planBeat(...)` for a target + duration and just applies it.
 */
import {
  type Camera,
  ZOOM_MAX,
  ZOOM_MIN,
  clampCamera,
  overviewCamera,
} from "./camera";

export type BeatSpeed = "slow" | "normal" | "fast" | "instant";

export type Beat =
  /** Rocket is hopping: soft-follow it. */
  | "hop"
  /** Rocket just landed: brief focus hold, then overview. */
  | "landing"
  /** Human route preview (#15) is open: frame every clickable stop. */
  | "route"
  /** Human must choose (Buy, duel stance, auction, ...): full overview. */
  | "decision"
  /** Plain return to the full board. */
  | "overview";

export interface BeatViewport {
  /** Canvas backing size (= board space size, see camera.ts). */
  w: number;
  h: number;
  /** CSS viewport size, used only to tell phone portrait from tablet/desktop. */
  screenW: number;
  screenH: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface BeatInput {
  beat: Beat;
  activePlayerIsHuman: boolean;
  speed: BeatSpeed;
  viewport: BeatViewport;
  /** Player panned/zoomed by hand: auto-follow is paused. */
  manualPaused: boolean;
  /** Header Speed scaling (0 = Instant). */
  animMs: (baseMs: number) => number;
  /** Active rocket in board space (hop / landing). */
  focus?: Point;
  /** Route preview points in board space: start + every clickable stop. */
  routePoints?: Point[];
}

export interface BeatPlan {
  /** Camera to glide to; null = leave the camera exactly where it is. */
  target: Camera | null;
  /** Glide duration in ms (already scaled by animMs; 0 = cut). */
  durationMs: number;
  /** Landing focus hold in ms before easing back to overview (0 = none). */
  holdMs: number;
  /** True when this plan is an auto-follow (hop / landing focus). */
  follow: boolean;
}

export const FOLLOW_ZOOM_WIDE = 1.4;
export const FOLLOW_ZOOM_PHONE = 1.6;
export const LANDING_HOLD_MS = 600;
export const HOP_FOLLOW_MS = 260;
export const OVERVIEW_MS = 450;
export const ROUTE_MS = 380;
/** Fraction of the route box added as margin on each side when framing. */
export const ROUTE_PAD = 0.18;

/** Phone portrait: narrow and taller than wide. */
export function isPhonePortrait(v: BeatViewport): boolean {
  return v.screenW <= 600 && v.screenH > v.screenW;
}

export function followZoom(v: BeatViewport): number {
  return isPhonePortrait(v) ? FOLLOW_ZOOM_PHONE : FOLLOW_ZOOM_WIDE;
}

/** Locked AI-turn rule: human always; AI at Slow/Normal only. Instant never follows. */
export function shouldFollow(isHuman: boolean, speed: BeatSpeed): boolean {
  if (speed === "instant") return false;
  if (isHuman) return true;
  return speed === "slow" || speed === "normal";
}

/** Camera that fits `points` with padding, clamped to zoom limits and board edges. */
export function frameRoute(points: Point[], v: BeatViewport): Camera {
  if (points.length === 0) return overviewCamera(v.w, v.h);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const padX = bw * ROUTE_PAD;
  const padY = bh * ROUTE_PAD;
  const fit = Math.min(v.w / (bw + 2 * padX), v.h / (bh + 2 * padY));
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fit));
  return clampCamera(
    { zoom, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 },
    v.w,
    v.h,
  );
}

const NONE: BeatPlan = { target: null, durationMs: 0, holdMs: 0, follow: false };

export function planBeat(input: BeatInput): BeatPlan {
  const { beat, viewport: v, animMs, speed } = input;
  const overview = (): BeatPlan => ({
    target: overviewCamera(v.w, v.h),
    durationMs: animMs(OVERVIEW_MS),
    holdMs: 0,
    follow: false,
  });

  switch (beat) {
    case "overview":
    case "decision":
      // Decisions always snap back, even after a manual pan, so the player
      // sees the whole board. Issued once at beat start, never per frame.
      return overview();
    case "route": {
      const pts = input.routePoints ?? [];
      if (pts.length === 0) return overview();
      return {
        target: frameRoute(pts, v),
        durationMs: animMs(ROUTE_MS),
        holdMs: 0,
        follow: false,
      };
    }
    case "hop":
    case "landing": {
      if (input.manualPaused || !input.focus) return NONE;
      if (!shouldFollow(input.activePlayerIsHuman, speed)) return NONE;
      const target = clampCamera(
        { zoom: followZoom(v), cx: input.focus.x, cy: input.focus.y },
        v.w,
        v.h,
      );
      return {
        target,
        durationMs: animMs(HOP_FOLLOW_MS),
        holdMs: beat === "landing" ? animMs(LANDING_HOLD_MS) : 0,
        follow: true,
      };
    }
  }
}

/**
 * Manual-pan pause latch: set by any manual pan/zoom, cleared by the next
 * turn start or Recenter.
 */
export interface ManualPause {
  paused(): boolean;
  manual(): void;
  turnStart(): void;
  recenter(): void;
}

export function createManualPause(): ManualPause {
  let paused = false;
  return {
    paused: () => paused,
    manual: () => {
      paused = true;
    },
    turnStart: () => {
      paused = false;
    },
    recenter: () => {
      paused = false;
    },
  };
}
