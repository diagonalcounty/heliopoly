/**
 * Journey ambient loop visibility-pause controller (#376).
 * Run: npx tsx src/journey/ambientLoop.test.ts
 */
import { createAmbientLoop, ringDriftOffset, sunShimmer } from "./ambientLoop";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function harness(init: { hidden?: boolean; visible?: boolean; reduced?: boolean } = {}) {
  const h = {
    hidden: init.hidden ?? false,
    visible: init.visible ?? true,
    reduced: init.reduced ?? false,
    pending: new Map<number, (t: number) => void>(),
    next: 1,
    rafCalls: 0,
    cafCalls: [] as number[],
    frames: 0,
  };
  const loop = createAmbientLoop({
    raf: (cb) => {
      h.rafCalls++;
      const id = h.next++;
      h.pending.set(id, cb);
      return id;
    },
    caf: (id) => {
      h.cafCalls.push(id);
      h.pending.delete(id);
    },
    tabHidden: () => h.hidden,
    boardVisible: () => h.visible,
    reducedMotion: () => h.reduced,
    onFrame: () => void h.frames++,
  });
  /** Fire the single pending frame (if any). */
  const fire = (t = 0) => {
    const [id, cb] = [...h.pending][0] ?? [];
    if (id === undefined || !cb) return false;
    h.pending.delete(id);
    cb(t);
    return true;
  };
  return { h, loop, fire };
}

// Visible + Enhanced: exactly one loop, even if sync() is called repeatedly.
{
  const { h, loop } = harness();
  loop.sync();
  loop.sync();
  loop.sync();
  ok(h.rafCalls === 1 && h.pending.size === 1, "one rAF only");
  ok(loop.running(), "running");
}

// Frames chain: one pending frame at a time.
{
  const { h, loop, fire } = harness();
  loop.sync();
  for (let i = 0; i < 5; i++) fire(i * 16);
  ok(h.frames === 5, "5 frames drawn");
  ok(h.pending.size === 1, "still exactly one pending");
}

// (1) visibilitychange -> hidden cancels the pending rAF, no new frame.
{
  const { h, loop, fire } = harness();
  loop.sync();
  const pendingId = [...h.pending.keys()][0]!;
  h.hidden = true; // document.visibilityState === "hidden"
  loop.sync(); // visibilitychange handler
  ok(h.cafCalls.includes(pendingId), "pending rAF cancelled");
  ok(h.pending.size === 0 && !loop.running(), "no frame scheduled");
  const before = h.rafCalls;
  ok(!fire(), "nothing to fire");
  ok(h.rafCalls === before, "no new rAF");
}

// A frame already in flight when the tab hides does not reschedule.
{
  const { h, loop } = harness();
  loop.sync();
  const [id, cb] = [...h.pending][0]!;
  h.pending.delete(id);
  h.hidden = true;
  const before = h.rafCalls;
  cb(10);
  ok(h.rafCalls === before && h.frames === 0, "in-flight frame draws nothing, schedules nothing");
  ok(!loop.running(), "stopped");
}

// (2) board not visible (Enhanced off / board hidden / Journey not shown) cancels the same way.
{
  const { h, loop } = harness();
  loop.sync();
  const pendingId = [...h.pending.keys()][0]!;
  h.visible = false;
  loop.sync();
  ok(h.cafCalls.includes(pendingId), "cancelled when board not visible");
  ok(h.pending.size === 0 && !loop.running(), "no new frame when board hidden");
}

// (3) visible again => exactly one loop, no duplicates across hide/show cycles.
{
  const { h, loop, fire } = harness();
  loop.sync();
  for (let i = 0; i < 4; i++) {
    h.hidden = true;
    loop.sync();
    h.hidden = false;
    loop.sync();
    loop.sync();
    ok(h.pending.size === 1, `one loop after resume #${i}`);
  }
  fire();
  fire();
  ok(h.pending.size === 1, "still one after frames");
  h.visible = false;
  loop.sync();
  h.visible = true;
  loop.sync();
  loop.sync();
  ok(h.pending.size === 1, "one loop after board re-shown");
}

// (4) prefers-reduced-motion: reduce never schedules.
{
  const { h, loop } = harness({ reduced: true });
  loop.sync();
  loop.sync();
  ok(h.rafCalls === 0 && !loop.running(), "reduced motion: never schedules");
  h.hidden = true;
  loop.sync();
  h.hidden = false;
  loop.sync();
  ok(h.rafCalls === 0, "still none after visibility toggles");
}

// Reduced motion switched on mid-loop cancels it.
{
  const { h, loop } = harness();
  loop.sync();
  h.reduced = true;
  loop.sync();
  ok(h.pending.size === 0 && !loop.running(), "reduced motion cancels live loop");
}

// stop() cancels; a later sync restarts once. Enhanced-off at start never schedules.
{
  const { h, loop } = harness();
  loop.sync();
  loop.stop();
  ok(h.pending.size === 0 && !loop.running(), "stop cancels");
  loop.stop();
  ok(h.cafCalls.length === 1, "stop idempotent (no stray cancel)");
  loop.sync();
  ok(h.pending.size === 1, "restart once");
  const off = harness({ visible: false });
  off.loop.sync();
  ok(off.h.rafCalls === 0, "Enhanced off: no loop");
}

// Motion math: ring drift scaled by Rings opacity; 0 => none; slow; shimmer subtle.
{
  ok(ringDriftOffset(60000, 0) === 0, "Rings 0 => no drift");
  ok(ringDriftOffset(60000, 1) > ringDriftOffset(60000, 0.5), "scales with Rings");
  ok(ringDriftOffset(1000, 1) < 3, "very slow (<3px/s)");
  for (let t = 0; t < 60000; t += 250) {
    const s = sunShimmer(t);
    ok(s.radius > 0.94 && s.radius < 1.06 && s.alpha > 0.85 && s.alpha < 1.15, "shimmer is subtle");
  }
}

console.log("ambientLoop tests passed");
