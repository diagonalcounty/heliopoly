/**
 * Journey Enhanced Board (Beta) arc hops (#373).
 * Pure timing / interpolation / highlight-state helpers plus a tiny effects
 * holder (ripples, route-stop lighting, ship pose) and an async hop driver.
 * Presentation only: never touches src/core state or RNG. Classic mode never
 * calls into this module.
 */

export interface Pt {
  x: number;
  y: number;
}

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

/** Classic per-step dwells (base ms, before Speed scaling). */
export const CLASSIC_DWELL_MS = {
  human: { stop: 420, pass: 140 },
  ai: { stop: 280, pass: 90 },
} as const;

/** Classic dwell for one step, scaled by Speed (what Classic `sleep()` waits). */
export function classicStepMs(
  ai: boolean,
  passThrough: boolean,
  animMs: (ms: number) => number,
): number {
  const d = ai ? CLASSIC_DWELL_MS.ai : CLASSIC_DWELL_MS.human;
  return animMs(passThrough ? d.pass : d.stop);
}

/** Share of a step spent in the arc hop (rest is the landing dwell). */
const HOP_FRAC_STOP = 0.55;
const HOP_FRAC_PASS = 0.85;

export interface StepPlan {
  hopMs: number;
  dwellMs: number;
  /** hopMs + dwellMs; never exceeds the Classic dwell for this step. */
  totalMs: number;
}

/**
 * Enhanced per-step timing. hop + dwell is carved out of the Classic dwell, so
 * a whole move takes exactly as long as Classic. Instant (animMs → 0) → all 0.
 */
export function enhancedStepPlan(
  ai: boolean,
  passThrough: boolean,
  animMs: (ms: number) => number,
): StepPlan {
  const totalMs = classicStepMs(ai, passThrough, animMs);
  if (totalMs <= 0) return { hopMs: 0, dwellMs: 0, totalMs: 0 };
  const hopMs = Math.round(
    totalMs * (passThrough ? HOP_FRAC_PASS : HOP_FRAC_STOP),
  );
  return { hopMs, dwellMs: totalMs - hopMs, totalMs };
}

export function enhancedTotalMs(
  frames: { passThrough: boolean }[],
  ai: boolean,
  animMs: (ms: number) => number,
): number {
  let t = 0;
  for (const f of frames) t += enhancedStepPlan(ai, f.passThrough, animMs).totalMs;
  return t;
}

export function classicTotalMs(
  frames: { passThrough: boolean }[],
  ai: boolean,
  animMs: (ms: number) => number,
): number {
  let t = 0;
  for (const f of frames) t += classicStepMs(ai, f.passThrough, animMs);
  return t;
}

// ---------------------------------------------------------------------------
// Lane interpolation
// ---------------------------------------------------------------------------

/** Total length of a polyline. */
export function polyLength(poly: Pt[]): number {
  let L = 0;
  for (let i = 1; i < poly.length; i++) {
    L += Math.hypot(poly[i]!.x - poly[i - 1]!.x, poly[i]!.y - poly[i - 1]!.y);
  }
  return L;
}

/**
 * Point + travel heading (radians, atan2 of the tangent) at fraction `u`
 * (0..1) of arc length along `poly`. u=0 / u=1 return the exact endpoints.
 */
export function pointAlong(
  poly: Pt[],
  u: number,
): { x: number; y: number; angle: number } {
  if (poly.length === 0) return { x: 0, y: 0, angle: 0 };
  if (poly.length === 1) return { x: poly[0]!.x, y: poly[0]!.y, angle: 0 };
  const total = polyLength(poly);
  const last = poly[poly.length - 1]!;
  const lastAngle = Math.atan2(
    last.y - poly[poly.length - 2]!.y,
    last.x - poly[poly.length - 2]!.x,
  );
  if (total <= 1e-9) return { x: last.x, y: last.y, angle: lastAngle };
  if (u <= 0) {
    const a = poly[0]!;
    const b = poly[1]!;
    return { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  if (u >= 1) return { x: last.x, y: last.y, angle: lastAngle };
  let remain = u * total;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1]!;
    const b = poly[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (seg <= 1e-9) continue;
    if (remain <= seg) {
      const k = remain / seg;
      return {
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    remain -= seg;
  }
  return { x: last.x, y: last.y, angle: lastAngle };
}

export const easeInOut = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

/** Lift arc: 0 at both ends, peak `peakPx` at the middle. */
export function liftAt(t: number, peakPx: number): number {
  if (t <= 0 || t >= 1) return 0;
  return Math.sin(Math.PI * t) * peakPx;
}

/** Shortest signed angle from a to b. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Landing squash: t is progress through the landing dwell (0..1). Returns
 * scale along the rocket axis (`along`) and across it (`across`); volume-ish
 * preserving, back to exactly 1/1 at t=1.
 */
export function landingSquash(
  t: number,
  strong: boolean,
): { along: number; across: number } {
  if (t <= 0 || t >= 1) return { along: 1, across: 1 };
  const amp = strong ? 0.28 : 0.14;
  // Fast compress, slower recover.
  const k = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
  const e = Math.sin((Math.PI / 2) * k) * amp;
  return { along: 1 - e, across: 1 + e * 0.7 };
}

// ---------------------------------------------------------------------------
// Ripples
// ---------------------------------------------------------------------------

/** Base ripple lifetimes (ms, before Speed scaling). */
export const RIPPLE_MS = { pass: 260, final: 620 } as const;

export interface RippleLook {
  /** 0..1 progress; radius = r0 + (r1 - r0) * grow. */
  grow: number;
  alpha: number;
  lineWidth: number;
  rings: number;
}

/** Ripple look at age/dur. Final stop is larger, brighter, double ring. */
export function rippleLook(
  age: number,
  dur: number,
  strong: boolean,
  reduced: boolean,
): RippleLook | null {
  if (dur <= 0 || age < 0 || age >= dur) return null;
  const t = age / dur;
  const peak = strong ? 0.9 : 0.5;
  return {
    // Reduced motion: no growth, just a static ring that fades.
    grow: reduced ? 0.5 : 1 - (1 - t) ** 2,
    alpha: peak * (1 - t),
    lineWidth: strong ? 3 : 1.75,
    rings: strong && !reduced ? 2 : 1,
  };
}

// ---------------------------------------------------------------------------
// Route-stop highlight state
// ---------------------------------------------------------------------------

export type RouteStopState = "unlit" | "lit" | "break" | "break-lit";

/**
 * State of each route stop: the first `litCount` stops are lit (in order, as the
 * rocket passes them); `breakIndex` is the chosen break stop and always carries
 * the distinct marker.
 */
export function routeStopStates(
  stopCount: number,
  litCount: number,
  breakIndex: number,
): RouteStopState[] {
  const out: RouteStopState[] = [];
  for (let i = 0; i < stopCount; i++) {
    const lit = i < litCount;
    out.push(i === breakIndex ? (lit ? "break-lit" : "break") : lit ? "lit" : "unlit");
  }
  return out;
}

// ---------------------------------------------------------------------------
// Effects holder (drawn by main.ts when Enhanced is on)
// ---------------------------------------------------------------------------

export interface ShipPose {
  x: number;
  y: number;
  /** Rotation for ctx.rotate (nose-up token): heading + PI/2, or 0 = upright. */
  rot: number;
  along: number;
  across: number;
}

interface Ripple {
  x: number;
  y: number;
  t0: number;
  durMs: number;
  strong: boolean;
  reduced: boolean;
}

export interface RouteFx {
  stops: { x: number; y: number }[];
  breakIndex: number;
  litCount: number;
  color: string;
}

export interface HopFx {
  pose: Record<string, ShipPose>;
  route: RouteFx | null;
  ripples: Ripple[];
  addRipple(x: number, y: number, durMs: number, strong: boolean, reduced: boolean): void;
  /** Drop expired ripples; true while any remain. */
  pruneRipples(now: number): boolean;
}

export function createHopFx(): HopFx {
  const fx: HopFx = {
    pose: {},
    route: null,
    ripples: [],
    addRipple(x, y, durMs, strong, reduced) {
      if (durMs <= 0) return;
      fx.ripples.push({ x, y, t0: performance.now(), durMs, strong, reduced });
    },
    pruneRipples(now) {
      fx.ripples = fx.ripples.filter((r) => now - r.t0 < r.durMs);
      return fx.ripples.length > 0;
    },
  };
  return fx;
}

/** Draw ripples + route-stop lights (below ships). */
export function drawHopFxUnder(
  ctx: CanvasRenderingContext2D,
  fx: HopFx,
  baseR: number,
): void {
  const now = performance.now();
  const rt = fx.route;
  if (rt) {
    const states = routeStopStates(rt.stops.length, rt.litCount, rt.breakIndex);
    ctx.save();
    ctx.lineWidth = 2;
    states.forEach((st, i) => {
      const s = rt.stops[i]!;
      const lit = st === "lit" || st === "break-lit";
      ctx.globalAlpha = lit ? 0.95 : 0.4;
      ctx.strokeStyle = lit ? rt.color : "rgba(232,238,252,0.8)";
      ctx.beginPath();
      ctx.arc(s.x, s.y, baseR + (lit ? 7 : 5), 0, Math.PI * 2);
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = rt.color;
        ctx.globalAlpha = 0.22;
        ctx.fill();
      }
      if (st === "break" || st === "break-lit") {
        // Distinct chosen-break marker: gold diamond around the stop.
        const d = baseR + 13;
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffc857";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - d);
        ctx.lineTo(s.x + d, s.y);
        ctx.lineTo(s.x, s.y + d);
        ctx.lineTo(s.x - d, s.y);
        ctx.closePath();
        ctx.stroke();
        ctx.lineWidth = 2;
      }
    });
    ctx.restore();
  }
  for (const r of fx.ripples) {
    const look = rippleLook(now - r.t0, r.durMs, r.strong, r.reduced);
    if (!look) continue;
    ctx.save();
    ctx.strokeStyle = "#ffc857";
    ctx.lineWidth = look.lineWidth;
    for (let k = 0; k < look.rings; k++) {
      const g = Math.max(0, look.grow - k * 0.25);
      const r0 = baseR + 2;
      const r1 = baseR + (r.strong ? 34 : 20);
      ctx.globalAlpha = look.alpha * (k === 0 ? 1 : 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r0 + (r1 - r0) * g, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Hop driver
// ---------------------------------------------------------------------------

export interface HopFrame {
  nodeId: string;
  passThrough: boolean;
}

export interface HopDeps {
  playerId: string;
  startNodeId: string;
  frames: HopFrame[];
  ai: boolean;
  animMs: (ms: number) => number;
  reducedMotion: boolean;
  fx: HopFx;
  /** Projected board-space lane polyline for the hop from -> to. */
  lanePoly: (fromId: string, toId: string) => Pt[];
  /** Token slot offset from the node centre (matches Classic's resting slot). */
  slot: Pt;
  /** Route stops in play (projected), for lighting. */
  route: RouteFx | null;
  /** Make `nodeId` the ship's resting visual node (Classic bookkeeping). */
  setVisual: (nodeId: string) => void;
  /** Called at the start of each step (cue + camera beat). */
  onStep: (nodeId: string) => void;
  redraw: () => void;
}

const LIFT_PEAK_PX = 14;
const HOP_PEAK_FRAC = 1;

/** Assumed display frame interval for deadline rounding (60 Hz). */
export const FRAME_MS = 1000 / 60;

/**
 * A timed phase is done at the frame nearest its absolute deadline: finishing
 * up to half a frame early balances finishing up to half a frame late, so
 * rAF quantisation never accumulates (the next phase starts at the *scheduled*
 * deadline, not the actual frame time).
 */
export function phaseDone(now: number, deadline: number, frameMs = FRAME_MS): boolean {
  return now + frameMs / 2 >= deadline;
}

/** Break stop index for a route, or -1 when no Break was chosen. */
export function breakIndexFor(breakCount: number, steps: number): number {
  return breakCount > 0 && steps > 0 ? steps - 1 : -1;
}

/**
 * Runs `tick(t)` over the absolute window [startAt, endAt] on rAF. Progress is
 * measured from the scheduled start, so overshoot carries into the next phase.
 */
function frameWait(
  startAt: number,
  endAt: number,
  tick: (t: number) => void,
): Promise<void> {
  const span = Math.max(1, endAt - startAt);
  return new Promise((resolve) => {
    const step = (now: number) => {
      const done = phaseDone(now, endAt);
      tick(done ? 1 : Math.max(0, (now - startAt) / span));
      if (done) resolve();
      else requestAnimationFrame(step);
    };
    if (phaseDone(performance.now(), endAt)) {
      tick(1);
      resolve();
    } else requestAnimationFrame(step);
  });
}

let rippleRaf = 0;
function ensureRippleLoop(fx: HopFx, redraw: () => void): void {
  if (rippleRaf) return;
  const loop = (now: number) => {
    const alive = fx.pruneRipples(now);
    redraw();
    rippleRaf = alive ? requestAnimationFrame(loop) : 0;
  };
  rippleRaf = requestAnimationFrame(loop);
}

/**
 * Enhanced replacement for Classic's per-frame dwell loop. Each step's
 * hop + landing dwell sums to the Classic dwell for that step.
 * Instant / reduced motion: no arc, squash or ripple growth.
 */
export async function runArcHops(d: HopDeps): Promise<void> {
  const { fx, playerId } = d;
  const instant = d.animMs(1000) <= 0;
  const still = instant || d.reducedMotion;
  fx.route = d.route;
  let prev = d.startNodeId;
  let landedStops = 0;
  let heading = 0;
  let clock = performance.now();
  try {
    for (let i = 0; i < d.frames.length; i++) {
      const fr = d.frames[i]!;
      const final = i === d.frames.length - 1;
      const plan = enhancedStepPlan(d.ai, fr.passThrough, d.animMs);
      d.onStep(fr.nodeId);
      if (still) {
        delete fx.pose[playerId];
        d.setVisual(fr.nodeId);
      } else {
        const poly = d.lanePoly(prev, fr.nodeId);
        const slotOf = (p: Pt): Pt => ({ x: p.x + d.slot.x, y: p.y + d.slot.y });
        const hopStart = clock;
        clock += plan.hopMs;
        await frameWait(hopStart, clock, (t) => {
          const e = easeInOut(t);
          const p = pointAlong(poly, e);
          heading = p.angle;
          const lift = liftAt(t, LIFT_PEAK_PX * HOP_PEAK_FRAC);
          const q = slotOf(p);
          fx.pose[playerId] = {
            x: q.x,
            y: q.y - lift,
            rot: p.angle + Math.PI / 2,
            along: 1,
            across: 1,
          };
          d.redraw();
        });
        d.setVisual(fr.nodeId);
      }
      const end = pointAlong(d.lanePoly(prev, fr.nodeId), 1);
      const endSlot = { x: end.x + d.slot.x, y: end.y + d.slot.y };
      if (!fr.passThrough && fx.route) fx.route.litCount = ++landedStops;
      if (!instant) {
        fx.addRipple(
          end.x,
          end.y,
          d.animMs(final ? RIPPLE_MS.final : RIPPLE_MS.pass),
          final,
          d.reducedMotion,
        );
        ensureRippleLoop(fx, d.redraw);
      }
      if (still) {
        d.redraw();
        if (plan.totalMs > 0) {
          await new Promise<void>((r) => setTimeout(r, plan.totalMs));
          clock = performance.now();
        }
      } else {
        const startRot = heading + Math.PI / 2;
        const dwellStart = clock;
        clock += Math.max(1, plan.dwellMs);
        await frameWait(dwellStart, clock, (t) => {
          const sq = landingSquash(t, final);
          // Final stop eases the nose back upright; pass-throughs keep heading.
          const rot = final
            ? startRot + angleDelta(startRot, 0) * easeInOut(t)
            : startRot;
          fx.pose[playerId] = {
            x: endSlot.x,
            y: endSlot.y,
            rot,
            along: sq.along,
            across: sq.across,
          };
          d.redraw();
        });
      }
      prev = fr.nodeId;
    }
  } finally {
    delete fx.pose[playerId];
    fx.route = null;
  }
}
