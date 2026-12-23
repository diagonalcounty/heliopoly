/**
 * Journey Enhanced Board camera choreography state machine (#372).
 * Run: npx tsx src/journey/cameraBeats.test.ts
 */
import { ZOOM_MAX, ZOOM_MIN, clampCamera } from "./camera";
import {
  type Beat,
  type BeatInput,
  type BeatSpeed,
  type BeatViewport,
  createManualPause,
  frameRoute,
  planBeat,
  shouldFollow,
} from "./cameraBeats";

function ok(c: unknown, m: string): void {
  if (!c) throw new Error(m);
}
const near = (a: number, b: number, eps = 1e-6) => ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

const MULT: Record<BeatSpeed, number> = { slow: 1.65, normal: 1, fast: 0.42, instant: 0 };
const animFor = (s: BeatSpeed) => (ms: number) =>
  MULT[s] <= 0 || ms <= 0 ? 0 : Math.round(ms * MULT[s]);

const PHONE: BeatViewport = { w: 780, h: 780, screenW: 390, screenH: 844 };
const IPAD: BeatViewport = { w: 900, h: 900, screenW: 1180, screenH: 820 };
const DESKTOP: BeatViewport = { w: 1000, h: 1000, screenW: 1440, screenH: 900 };
const VIEWPORTS = [PHONE, IPAD, DESKTOP];

function input(over: Partial<BeatInput> & { beat: Beat }): BeatInput {
  const speed = over.speed ?? "normal";
  return {
    activePlayerIsHuman: true,
    speed,
    viewport: DESKTOP,
    manualPaused: false,
    animMs: animFor(speed),
    focus: { x: 500, y: 500 },
    ...over,
  };
}

// Follow zoom: 1.4x desktop/iPad, 1.6x phone portrait, centered on the rocket.
for (const [vp, z] of [
  [DESKTOP, 1.4],
  [IPAD, 1.4],
  [PHONE, 1.6],
] as const) {
  const f = { x: vp.w / 2, y: vp.h / 2 };
  const p = planBeat(input({ beat: "hop", viewport: vp, focus: f }));
  ok(p.follow && p.target, "hop follows");
  near(p.target!.zoom, z);
  near(p.target!.cx, f.x);
  near(p.target!.cy, f.y);
}

// Landing hold: 600 ms Normal, scales with animMs(); Instant -> end state only.
for (const [s, ms] of [
  ["normal", 600],
  ["slow", 990],
  ["fast", 252],
] as const) {
  const p = planBeat(input({ beat: "landing", speed: s }));
  ok(p.holdMs === ms, `${s} hold ${p.holdMs} !== ${ms}`);
}
{
  const p = planBeat(input({ beat: "landing", speed: "instant" }));
  ok(p.target === null && p.holdMs === 0 && p.durationMs === 0, "instant landing = no travel");
  const ov = planBeat(input({ beat: "overview", speed: "instant" }));
  ok(ov.target !== null && ov.durationMs === 0, "instant overview cuts");
}

// Decisions snap back to overview; route framing while preview open.
for (const vp of VIEWPORTS) {
  const p = planBeat(input({ beat: "decision", viewport: vp }));
  ok(p.target && p.target.zoom === 1, "decision -> overview zoom");
  near(p.target!.cx, vp.w / 2);
  near(p.target!.cy, vp.h / 2);
  // Even after a manual pan, a decision still snaps to overview.
  const q = planBeat(input({ beat: "decision", viewport: vp, manualPaused: true }));
  ok(q.target && q.target.zoom === 1, "decision overrides manual pause");
}
{
  const pts = [
    { x: 300, y: 300 },
    { x: 380, y: 340 },
    { x: 420, y: 420 },
  ];
  const p = planBeat(input({ beat: "route", viewport: PHONE, routePoints: pts }));
  ok(p.target && p.target.zoom > 1 && p.target.zoom <= ZOOM_MAX, "route zoomed in, in range");
  const c = p.target!;
  for (const pt of pts) {
    const sx = (pt.x - c.cx) * c.zoom + PHONE.w / 2;
    const sy = (pt.y - c.cy) * c.zoom + PHONE.h / 2;
    ok(sx >= 0 && sx <= PHONE.w && sy >= 0 && sy <= PHONE.h, "every route stop visible");
  }
  // A route spanning the whole board falls back to overview framing.
  const wide = frameRoute(
    [{ x: 0, y: 0 }, { x: PHONE.w, y: PHONE.h }],
    PHONE,
  );
  ok(wide.zoom === ZOOM_MIN, "huge route clamps to ZOOM_MIN");
  // No route points -> overview.
  const none = planBeat(input({ beat: "route", routePoints: [] }));
  ok(none.target?.zoom === 1, "empty route = overview");
}

// AI-turn rule per Speed.
{
  const exp: [boolean, BeatSpeed, boolean][] = [
    [false, "slow", true],
    [false, "normal", true],
    [false, "fast", false],
    [false, "instant", false],
    [true, "slow", true],
    [true, "normal", true],
    [true, "fast", true],
    [true, "instant", false],
  ];
  for (const [human, speed, want] of exp) {
    ok(shouldFollow(human, speed) === want, `shouldFollow(${human},${speed})`);
    const p = planBeat(input({ beat: "hop", activePlayerIsHuman: human, speed }));
    ok(p.follow === want && (p.target !== null) === want, `hop ${human}/${speed}`);
  }
}

// Manual pause suppresses follow; cleared by next turn and by Recenter.
{
  const pause = createManualPause();
  ok(!pause.paused(), "starts unpaused");
  pause.manual();
  const p = planBeat(input({ beat: "hop", manualPaused: pause.paused() }));
  ok(p.target === null && !p.follow, "paused: no follow target");
  const l = planBeat(input({ beat: "landing", manualPaused: pause.paused() }));
  ok(l.target === null && l.holdMs === 0, "paused: no landing focus");
  pause.turnStart();
  ok(!pause.paused(), "next turn clears");
  pause.manual();
  pause.recenter();
  ok(!pause.paused(), "recenter clears");
  ok(planBeat(input({ beat: "hop", manualPaused: pause.paused() })).follow, "follows again");
}

// Clamping: targets stay in zoom limits and inside the board edges.
for (const vp of VIEWPORTS) {
  const corners = [
    { x: 0, y: 0 },
    { x: vp.w, y: 0 },
    { x: 0, y: vp.h },
    { x: vp.w, y: vp.h },
    { x: vp.w / 2, y: 3 },
  ];
  for (const f of corners) {
    for (const beat of ["hop", "landing"] as const) {
      const c = planBeat(input({ beat, viewport: vp, focus: f })).target!;
      ok(c.zoom >= ZOOM_MIN && c.zoom <= ZOOM_MAX, "zoom in limits");
      const hw = vp.w / 2 / c.zoom;
      const hh = vp.h / 2 / c.zoom;
      ok(c.cx - hw >= -1e-6 && c.cx + hw <= vp.w + 1e-6, "no empty space (x)");
      ok(c.cy - hh >= -1e-6 && c.cy + hh <= vp.h + 1e-6, "no empty space (y)");
      const again = clampCamera(c, vp.w, vp.h);
      near(again.cx, c.cx);
      near(again.cy, c.cy);
    }
  }
}

console.log("cameraBeats tests passed");
