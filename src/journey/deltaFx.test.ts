/**
 * Journey Enhanced Board delta chip timing + placement (#374).
 * Run: npx tsx src/journey/deltaFx.test.ts
 */
import { fxPlan, placeFx, FX_LIFE_BASE_MS } from "./deltaFx";
import { createFxDeferrer, createFxLedger } from "./fxLifecycle";
import { insideRect, rectsIntersect, rocketBox, type Rect } from "./travelDice";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}
const MULT = { slow: 1.65, normal: 1, fast: 0.42, instant: 0 } as const;
const animFor = (m: number) => (ms: number) =>
  m <= 0 || ms <= 0 ? 0 : Math.max(0, Math.round(ms * m));

// Timing: Normal fades within ~1.2 s; Instant holds (no timers); reduced = static.
{
  const n = fxPlan(animFor(1), false, false);
  ok(n.motion && n.lifeMs === FX_LIFE_BASE_MS && n.lifeMs <= 1200, "normal life");
  ok(fxPlan(animFor(MULT.fast), false, false).lifeMs < n.lifeMs, "fast shorter");
  ok(fxPlan(animFor(MULT.slow), false, false).lifeMs > n.lifeMs, "slow longer");
  const i = fxPlan(animFor(0), false, true);
  ok(!i.motion && i.lifeMs === 0 && i.fadeMs === 0 && i.sweepStepMs === 0, "instant static");
  const r = fxPlan(animFor(1), true, false);
  ok(!r.motion && r.sweepStepMs === 0 && r.lifeMs > 0 && r.fadeMs > 0, "reduced = static + fade");
}

// Placement: never touches the rocket/label exclusion box, stays on stage,
// across viewports, zooms, shared-node clusters and node positions.
const STAGES = [
  { w: 1280, h: 700 },
  { w: 820, h: 800 },
  { w: 1180, h: 640 },
  { w: 358, h: 380 },
];
let n = 0;
for (const stage of STAGES) {
  const stageRect: Rect = { x: 0, y: 0, w: stage.w, h: stage.h };
  for (const scale of [0.5, 1, 2, 3.2]) {
    for (const rockets of [0, 1, 4]) {
      for (const fx of [0.05, 0.3, 0.5, 0.95]) {
        for (const fy of [0.05, 0.4, 0.5, 0.95]) {
          const anchor = { x: stage.w * fx, y: stage.h * fy, scale, rockets };
          const avoid: Rect[] = [
            { x: 6, y: 6, w: 110, h: 34 },
            { x: stage.w - 130, y: stage.h - 44, w: 124, h: 38 },
          ];
          const placed: Rect[] = [];
          for (let k = 0; k < 3; k++) {
            const box = { w: 78 + k * 10, h: 26 };
            const r = placeFx({ stage, anchor, box, avoid: [...avoid, ...placed] });
            const excl = rocketBox(anchor, scale, Math.max(1, rockets));
            const big = excl.w > stage.w * 0.7 || excl.h > stage.h * 0.7;
            if (!big) {
              ok(!rectsIntersect(r, excl), `covers rocket stage=${stage.w} s=${scale} r=${rockets} @${fx},${fy} k=${k}`);
            }
            ok(insideRect(r, stageRect), "inside stage");
            if (!big) placed.push(r);
            n++;
          }
          // Stacked chips on one node do not overlap each other when room exists.
          const small = excl0(anchor, scale, rockets);
          if (small && placed.length === 3) {
            for (let a = 0; a < 3; a++)
              for (let b = a + 1; b < 3; b++)
                ok(!rectsIntersect(placed[a]!, placed[b]!), `stack overlap ${a},${b}`);
          }
        }
      }
    }
  }
}
function excl0(a: { x: number; y: number }, scale: number, rockets: number): boolean {
  const e = rocketBox(a, scale, Math.max(1, rockets));
  return e.w < 300 && e.h < 300;
}
ok(n > 1000, "placement sweep ran");

// Anchor on the active rocket (Earth start cluster of 4): chip sits outside it.
{
  const anchor = { x: 640, y: 350, scale: 1.4, rockets: 4 };
  const r = placeFx({ stage: { w: 1280, h: 700 }, anchor, box: { w: 90, h: 28 }, avoid: [] });
  ok(!rectsIntersect(r, rocketBox(anchor, 1.4, 4)), "cluster clear");
  // Hugging: close to the space, not flung to a corner.
  ok(Math.abs(r.x + r.w / 2 - 640) < 260 && Math.abs(r.y + r.h / 2 - 350) < 260, "near the space");
}

console.log("deltaFx tests passed");

// Lifecycle: timed effects survive the next action; Instant-held ones do not;
// everything clears on toggle-off / New Game.
{
  const l = createFxLedger<string>();
  l.add("timedA", false);
  l.add("heldA", true);
  l.add("timedB", false);
  const dropped = l.actionStart();
  ok(dropped.join() === "heldA", "action start drops only Instant-held");
  ok(l.keys().join() === "timedA,timedB", "timed effects survive next action");
  l.expire(["timedA"]);
  ok(l.keys().join() === "timedB", "timed effect leaves on its own TTL");
  l.add("heldB", true);
  const all = l.reset();
  ok(all.length === 2 && l.keys().length === 0, "toggle-off / New Game clears all");
  ok(l.actionStart().length === 0, "nothing left after reset");
}

// Deferred card effects: fire on dismiss; cancelled cleanly on toggle-off / reset.
{
  const d = createFxDeferrer();
  const log: string[] = [];
  d.defer(() => log.push("strike"));
  d.defer(() => log.push("depot"));
  ok(d.pending() === 2 && log.length === 0, "nothing plays under the card");
  ok(d.flush() === 2 && log.join() === "strike,depot", "fire in order on dismiss");
  ok(d.pending() === 0 && d.flush() === 0, "flush is one-shot");
  d.defer(() => log.push("late"));
  d.cancel();
  ok(d.pending() === 0 && d.flush() === 0 && !log.includes("late"), "cancel discards pending");
}

console.log("deltaFx lifecycle tests passed");
