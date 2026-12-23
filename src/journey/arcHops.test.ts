/**
 * Journey Enhanced Board arc hops (#373).
 * Run: npx tsx src/journey/arcHops.test.ts
 */
import { sampleLaneCurve, sampleLanePolyline } from "../core/laneCurve";
import {
  angleDelta,
  breakIndexFor,
  phaseDone,
  classicStepMs,
  classicTotalMs,
  enhancedStepPlan,
  enhancedTotalMs,
  landingSquash,
  liftAt,
  pointAlong,
  rippleLook,
  routeStopStates,
} from "./arcHops";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}
const near = (a: number, b: number, eps = 1e-6) =>
  ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

const MULT = { slow: 1.65, normal: 1, fast: 0.42, instant: 0 } as const;
const animFor = (m: number) => (ms: number) =>
  m <= 0 || ms <= 0 ? 0 : Math.max(0, Math.round(ms * m));

// A route with gravity pass-throughs, final stop = chosen break stop.
const frames = [
  { passThrough: false },
  { passThrough: true },
  { passThrough: false },
  { passThrough: false },
  { passThrough: true },
  { passThrough: false },
];

for (const [name, m] of Object.entries(MULT)) {
  const animMs = animFor(m);
  for (const ai of [false, true]) {
    for (const fr of frames) {
      const p = enhancedStepPlan(ai, fr.passThrough, animMs);
      const c = classicStepMs(ai, fr.passThrough, animMs);
      ok(p.totalMs <= c, `${name} ai=${ai} step ${p.totalMs} > ${c}`);
      ok(p.hopMs + p.dwellMs === p.totalMs, "hop+dwell");
      ok(p.hopMs >= 0 && p.dwellMs >= 0, "non-negative");
      if (m === 0) ok(p.totalMs === 0 && p.hopMs === 0, "instant = 0");
    }
    const e = enhancedTotalMs(frames, ai, animMs);
    const c = classicTotalMs(frames, ai, animMs);
    ok(e <= c * 1.1 + 1e-9, `${name} ai=${ai} total ${e} > 1.10x ${c}`);
    if (m === 0) ok(e === 0, "instant total 0");
  }
}
// Classic reference values at Normal.
const n = animFor(1);
ok(classicStepMs(false, false, n) === 420 && classicStepMs(false, true, n) === 140, "human dwell");
ok(classicStepMs(true, false, n) === 280 && classicStepMs(true, true, n) === 90, "ai dwell");

// Lane interpolation endpoints follow the curved polyline.
const sun = { x: 450, y: 450 };
const a = { x: 600, y: 450 };
const b = { x: 450, y: 600 };
const poly = sampleLaneCurve(a, b, sun, 0);
const p0 = pointAlong(poly, 0);
const p1 = pointAlong(poly, 1);
near(p0.x, a.x); near(p0.y, a.y);
near(p1.x, b.x); near(p1.y, b.y);
const mid = pointAlong(poly, 0.5);
const chordMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
ok(Math.hypot(mid.x - chordMid.x, mid.y - chordMid.y) > 1, "curved lane bows off the chord");
const multi = sampleLanePolyline([a, b, { x: 300, y: 450 }], sun, 0);
const m1 = pointAlong(multi, 1);
near(m1.x, 300); near(m1.y, 450);
ok(pointAlong([], 0.5).x === 0, "empty poly safe");
near(pointAlong([a, a], 0.5).x, a.x);
near(pointAlong([{ x: 0, y: 0 }, { x: 10, y: 0 }], 0.5).x, 5);

// Lift / squash / angles.
near(liftAt(0, 14), 0); near(liftAt(1, 14), 0); near(liftAt(0.5, 14), 14);
ok(landingSquash(0, true).along === 1 && landingSquash(1, true).along === 1, "squash ends at 1");
ok(landingSquash(0.25, true).along < landingSquash(0.25, false).along, "final squashes harder");
near(angleDelta(0.1, Math.PI * 2 - 0.1), -0.2);

// Ripples: final stronger than pass-through; none when expired / zero.
const rp = rippleLook(100, 600, false, false)!;
const rf = rippleLook(100, 600, true, false)!;
ok(rf.alpha > rp.alpha && rf.lineWidth > rp.lineWidth && rf.rings > rp.rings, "final ripple stronger");
ok(rippleLook(600, 600, true, false) === null && rippleLook(0, 0, true, false) === null, "ripple ends");
ok(rippleLook(100, 600, true, true)!.grow === rippleLook(300, 600, true, true)!.grow, "reduced motion: no growth");

// Route-stop lighting + break marker.
ok(routeStopStates(4, 0, 2).join() === "unlit,unlit,break,unlit", "initial");
ok(routeStopStates(4, 2, 2).join() === "lit,lit,break,unlit", "partial");
ok(routeStopStates(4, 3, 2).join() === "lit,lit,break-lit,unlit", "break lit");
ok(routeStopStates(0, 0, -1).length === 0, "empty");

// Break marker only when a Break was chosen.
ok(breakIndexFor(0, 5) === -1, "break 0 -> no break index");
ok(breakIndexFor(2, 5) === 4, "break>0 -> final landing index");
ok(breakIndexFor(1, 0) === -1, "no steps -> none");
ok(!routeStopStates(5, 5, breakIndexFor(0, 5)).some((x) => x.startsWith("break")), "Break=0: no marker");
{
  const st = routeStopStates(6, 3, breakIndexFor(2, 3));
  ok(st.join() === "lit,lit,break-lit,unlit,unlit,unlit", "Break>0: marker on chosen stop, rest unlit");
}

// Cumulative-deadline scheduling vs Classic, simulated rAF ticks.
function simulate(
  fr: { passThrough: boolean }[],
  ai: boolean,
  anim: (ms: number) => number,
  frameMs: number,
  offset: number,
): number {
  let clock = 0; // scheduled
  let now = 0; // actual
  const wait = (deadline: number) => {
    if (phaseDone(now, deadline, frameMs)) return;
    do {
      now = Math.max(now + 1e-6, Math.floor((now - offset) / frameMs + 1) * frameMs + offset);
    } while (!phaseDone(now, deadline, frameMs));
  };
  for (const f of fr) {
    const plan = enhancedStepPlan(ai, f.passThrough, anim);
    clock += plan.hopMs;
    wait(clock);
    clock += Math.max(1, plan.dwellMs);
    wait(clock);
  }
  return now;
}
{
  const route = [
    { passThrough: true },
    { passThrough: true },
    { passThrough: false },
    { passThrough: true },
    { passThrough: false },
    { passThrough: true },
    { passThrough: false }, // chosen break stop
  ];
  for (const ai of [false, true]) {
    for (const [name, m] of Object.entries(MULT)) {
      if (m <= 0) continue;
      const anim = animFor(m);
      const classic = classicTotalMs(route, ai, anim);
      for (const fm of [16.7, 8.33, 6.9]) {
        for (const off of [0, 5, 11]) {
          const t = simulate(route, ai, anim, fm, off);
          ok(
            t <= classic * 1.1,
            `${ai ? "ai" : "human"} ${name} frame ${fm}: ${t} > 1.10x ${classic}`,
          );
        }
      }
    }
  }
}

console.log("arcHops tests passed");
