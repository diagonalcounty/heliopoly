/**
 * Journey Enhanced Board ledger/auction/duel framing (#379).
 * Run: npx tsx src/journey/eventFraming.test.ts
 */
import { ZOOM_MAX, ZOOM_MIN, overviewCamera } from "./camera";
import { FOLLOW_ZOOM_PHONE, FOLLOW_ZOOM_WIDE, type BeatViewport } from "./cameraBeats";
import {
  type FrameInput,
  frameTarget,
  planClash,
  planEventFrame,
  planRelease,
  shoveFromNode,
} from "./eventFraming";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}
const MULT = { slow: 1.65, normal: 1, fast: 0.42, instant: 0 } as const;
const animFor = (m: number) => (ms: number) =>
  m <= 0 || ms <= 0 ? 0 : Math.max(0, Math.round(ms * m));
const WIDE: BeatViewport = { w: 1200, h: 800, screenW: 1200, screenH: 800 };
const PHONE: BeatViewport = { w: 1200, h: 800, screenW: 390, screenH: 844 };

function base(over: Partial<FrameInput> = {}): FrameInput {
  return {
    kind: "ledger",
    points: [{ x: 600, y: 400 }],
    activePlayerIsHuman: true,
    humanDecision: false,
    speed: "normal",
    viewport: WIDE,
    reducedMotion: false,
    manualPaused: false,
    animMs: animFor(1),
    ...over,
  };
}
function inBoard(c: { cx: number; cy: number; zoom: number }, v: BeatViewport): boolean {
  const hw = v.w / 2 / c.zoom;
  const hh = v.h / 2 / c.zoom;
  return (
    c.zoom >= ZOOM_MIN - 1e-9 &&
    c.zoom <= ZOOM_MAX + 1e-9 &&
    c.cx - hw >= -1e-6 &&
    c.cx + hw <= v.w + 1e-6 &&
    c.cy - hh >= -1e-6 &&
    c.cy + hh <= v.h + 1e-6
  );
}

// Ledger / auction: single body is centred at follow zoom (phone tighter).
for (const kind of ["ledger", "auction"] as const) {
  const t = planEventFrame(base({ kind, points: [{ x: 600, y: 400 }] })).target!;
  ok(t.cx === 600 && t.cy === 400 && t.zoom === FOLLOW_ZOOM_WIDE, `${kind} centred`);
  const p = planEventFrame(base({ kind, viewport: PHONE })).target!;
  ok(p.zoom === FOLLOW_ZOOM_PHONE, `${kind} phone zoom`);
}

// Edge body: clamped so the view never leaves the board.
{
  for (const pt of [
    { x: 5, y: 5 },
    { x: 1195, y: 795 },
    { x: 5, y: 795 },
    { x: 1195, y: 5 },
  ]) {
    const t = planEventFrame(base({ points: [pt] })).target!;
    ok(inBoard(t, WIDE), `edge clamp ${pt.x},${pt.y}`);
    const tp = planEventFrame(base({ points: [pt], viewport: PHONE })).target!;
    ok(inBoard(tp, PHONE), `edge clamp phone ${pt.x},${pt.y}`);
  }
}

// Duel: bounds of both rockets are inside the framed view.
{
  const a = { x: 400, y: 300 };
  const b = { x: 520, y: 360 };
  const c = planEventFrame(base({ kind: "duel", points: [a, b] })).target!;
  ok(inBoard(c, WIDE), "duel clamped");
  ok(c.zoom <= FOLLOW_ZOOM_WIDE, "duel not tighter than follow zoom");
  for (const p of [a, b]) {
    ok(Math.abs(p.x - c.cx) <= WIDE.w / 2 / c.zoom, "duel contains x");
    ok(Math.abs(p.y - c.cy) <= WIDE.h / 2 / c.zoom, "duel contains y");
  }
  ok(Math.abs(c.cx - 460) < 1e-6 && Math.abs(c.cy - 330) < 1e-6, "duel centred on midpoint");
  // Far apart: zooms out toward overview and still contains both.
  const far = frameTarget([{ x: 100, y: 100 }, { x: 1100, y: 700 }], WIDE);
  ok(far.zoom === ZOOM_MIN, "far rockets -> overview zoom");
  ok(inBoard(far, WIDE), "far clamped");
  const mid = frameTarget([{ x: 300, y: 300 }, { x: 800, y: 500 }], WIDE);
  for (const p of [{ x: 300, y: 300 }, { x: 800, y: 500 }]) {
    ok(Math.abs(p.x - mid.cx) <= WIDE.w / 2 / mid.zoom + 1e-6, "mid contains x");
    ok(Math.abs(p.y - mid.cy) <= WIDE.h / 2 / mid.zoom + 1e-6, "mid contains y");
  }
  // Both rockets on the same space frames like a single body.
  const ctr = { x: 600, y: 400 };
  const same = frameTarget([ctr, { ...ctr }], WIDE);
  ok(same.zoom === FOLLOW_ZOOM_WIDE && same.cx === ctr.x, "same-space duel = single");
  // Edge pair is clamped.
  ok(inBoard(frameTarget([{ x: 10, y: 10 }, { x: 40, y: 30 }], WIDE), WIDE), "edge pair clamped");
}

// Empty points / unresolved bodies leave the camera alone (decision still settles).
{
  ok(planEventFrame(base({ points: [] })).target === null, "no points -> null");
  const d = planEventFrame(base({ points: [], humanDecision: true })).target!;
  ok(d.zoom === 1, "decision with no points settles to overview");
}

// AI-turn rule: Slow/Normal only.
{
  for (const sp of ["slow", "normal"] as const)
    ok(
      planEventFrame(base({ activePlayerIsHuman: false, speed: sp })).target !== null,
      `AI frames at ${sp}`,
    );
  for (const sp of ["fast", "instant"] as const)
    ok(
      planEventFrame(base({ activePlayerIsHuman: false, speed: sp })).target === null,
      `AI no frame at ${sp}`,
    );
  ok(planEventFrame(base({ speed: "fast" })).target !== null, "human frames at fast");
}

// Instant: no framing; a human decision is a settled overview cut.
{
  ok(planEventFrame(base({ speed: "instant", animMs: animFor(0) })).target === null, "instant no frame");
  const d = planEventFrame(
    base({ speed: "instant", animMs: animFor(0), humanDecision: true, kind: "duel" }),
  );
  ok(d.target!.zoom === 1 && d.durationMs === 0, "instant decision cut to overview");
}

// Decision snap-back: human decision ignores manual pan; ambient framing respects it.
{
  ok(planEventFrame(base({ manualPaused: true })).target === null, "manual pause skips ambient");
  ok(
    planEventFrame(base({ manualPaused: true, humanDecision: true, kind: "auction" })).target !== null,
    "decision ignores manual pause",
  );
}

// Durations scale with Speed; reduced motion cuts.
{
  const d = (sp: keyof typeof MULT) =>
    planEventFrame(base({ speed: sp, animMs: animFor(MULT[sp]) })).durationMs;
  ok(d("slow") > d("normal") && d("normal") > d("fast") && d("fast") > 0, "speed scales");
  ok(planEventFrame(base({ reducedMotion: true })).durationMs === 0, "reduced cuts");
  ok(planEventFrame(base({ reducedMotion: true })).target !== null, "reduced still frames");
}

// Release.
{
  const r = planRelease(WIDE, animFor(1), false);
  const ov = overviewCamera(WIDE.w, WIDE.h);
  ok(r.target!.zoom === ov.zoom && r.target!.cx === ov.cx && r.durationMs > 0, "release eases to overview");
  ok(planRelease(WIDE, animFor(1), true).durationMs === 0, "release cuts when reduced");
  ok(planRelease(WIDE, animFor(0), false).durationMs === 0, "release cuts at instant");
}

// Clash.
{
  const n = planClash(animFor(1), false, false);
  ok(n.flash && n.shake && n.shove && n.flashMs > 0 && n.shakeMs > 0, "normal clash");
  ok(planClash(animFor(MULT.slow), false, false).flashMs > n.flashMs, "slow longer");
  ok(planClash(animFor(MULT.fast), false, false).shakeMs < n.shakeMs, "fast shorter");
  const r = planClash(animFor(1), true, false);
  ok(r.flash && !r.shake && r.shakeMs === 0, "reduced: static flash, no shake");
  const i = planClash(animFor(0), false, true);
  ok(!i.flash && !i.shake && !i.shove && i.flashMs === 0, "instant: end state only");
}

// Shove source: only when the engine moved the loser.
{
  ok(shoveFromNode("mars", "phobos") === "mars", "shoved from duel node");
  ok(shoveFromNode("earth", "earth") === null, "Earth holds: no shove");
  ok(shoveFromNode(null, "x") === null && shoveFromNode("x", undefined) === null, "unknown -> none");
}

console.log("eventFraming.test.ts ok");
