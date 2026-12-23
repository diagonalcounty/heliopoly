/**
 * Journey Enhanced Board (Beta) ambient life (#376). Presentation only.
 *
 * A tiny visibility-pause controller around requestAnimationFrame. All inputs
 * are injectable so it unit-tests without a DOM. The loop only ever runs while
 * Enhanced is on, the board is visible, the tab is visible, and the player has
 * not asked for reduced motion. No star twinkle: only Sun shimmer + ring drift.
 */

export interface AmbientLoopDeps {
  raf: (cb: (t: number) => void) => number;
  caf: (handle: number) => void;
  /** document.visibilityState === "hidden". */
  tabHidden: () => boolean;
  /** Enhanced on AND board on screen (not hidden, Journey shown). */
  boardVisible: () => boolean;
  reducedMotion: () => boolean;
  /** One ambient frame (draw). */
  onFrame: (t: number) => void;
}

export interface AmbientLoop {
  /** Re-evaluate inputs: start exactly one loop, or cancel the pending frame. */
  sync(): void;
  /** Hard stop (toggle-off / teardown). */
  stop(): void;
  running(): boolean;
}

export function createAmbientLoop(deps: AmbientLoopDeps): AmbientLoop {
  let handle = 0;
  let live = false;

  const shouldRun = () => !deps.reducedMotion() && !deps.tabHidden() && deps.boardVisible();

  function cancel(): void {
    if (live) deps.caf(handle);
    live = false;
    handle = 0;
  }

  function tick(t: number): void {
    live = false;
    handle = 0;
    if (!shouldRun()) return; // schedule no new frame
    deps.onFrame(t);
    // onFrame may have stopped us; only chain if still wanted and not rescheduled.
    if (!live && shouldRun()) {
      live = true;
      handle = deps.raf(tick);
    }
  }

  function sync(): void {
    if (!shouldRun()) {
      cancel();
      return;
    }
    if (live) return; // already looping: never duplicate
    live = true;
    handle = deps.raf(tick);
  }

  return { sync, stop: cancel, running: () => live };
}

// —— Pure motion math (no DOM) ——

/** Dashed-ring drift: very slow, scaled by the Rings opacity (0 => none). */
export const RING_DRIFT_PX_PER_S = 1.4;

export function ringDriftOffset(tMs: number, ringScale: number): number {
  const k = Math.min(1, Math.max(0, ringScale));
  if (k <= 0) return 0;
  return (tMs / 1000) * RING_DRIFT_PX_PER_S * k;
}

/** Sun corona shimmer: slow, small. Returns radius and alpha multipliers (1 = static). */
export function sunShimmer(tMs: number): { radius: number; alpha: number } {
  const s = Math.sin(tMs / 1700);
  const s2 = Math.sin(tMs / 2900 + 1.3);
  return { radius: 1 + 0.045 * s, alpha: 1 + 0.12 * s2 };
}
