/**
 * Journey Enhanced Board camera math (#371).
 * Run: npx tsx src/journey/camera.test.ts
 */
import {
  ZOOM_CLOSE,
  ZOOM_MAX,
  ZOOM_MIN,
  boardToScreen,
  clampCamera,
  isOffDefault,
  overviewCamera,
  panBy,
  screenToBoard,
  toggleOverviewClose,
  zoomAt,
} from "./camera";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}
const assert = {
  ok: (c: unknown, m = "assertion failed") => ok(c, m),
  equal: (a: unknown, b: unknown) => ok(a === b, `${String(a)} !== ${String(b)}`),
};

const W = 900;
const H = 900;
const near = (a: number, b: number, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

// Overview is identity.
{
  const c = overviewCamera(W, H);
  const p = screenToBoard(c, 123, 456, W, H);
  near(p.x, 123);
  near(p.y, 456);
  assert.equal(isOffDefault(c, W, H), false);
}

// screenToBoard inverts boardToScreen across zoom/pan states.
for (const zoom of [1, 1.3, 1.6, 2.2]) {
  for (const [cx, cy] of [
    [450, 450],
    [300, 700],
    [800, 120],
    [450, 450],
  ] as const) {
    const c = clampCamera({ cx, cy, zoom }, W, H);
    for (const [sx, sy] of [
      [0, 0],
      [450, 450],
      [899, 10],
      [123.5, 678.25],
    ] as const) {
      const b = screenToBoard(c, sx, sy, W, H);
      const s = boardToScreen(c, b.x, b.y, W, H);
      near(s.x, sx);
      near(s.y, sy);
      // board point inside the board when camera is clamped
      assert.ok(b.x >= -1e-6 && b.x <= W + 1e-6);
      assert.ok(b.y >= -1e-6 && b.y <= H + 1e-6);
    }
  }
}

// Clamps: zoom range and pan bounds.
{
  assert.equal(clampCamera({ cx: 450, cy: 450, zoom: 9 }, W, H).zoom, ZOOM_MAX);
  assert.equal(clampCamera({ cx: 450, cy: 450, zoom: 0.2 }, W, H).zoom, ZOOM_MIN);
  const c = clampCamera({ cx: -500, cy: 5000, zoom: 2 }, W, H);
  near(c.cx, W / 2 / 2);
  near(c.cy, H - H / 2 / 2);
  // at zoom 1 pan is pinned to center
  const o = panBy(overviewCamera(W, H), 200, -300, W, H);
  near(o.cx, 450);
  near(o.cy, 450);
  // drag moves content with the finger
  const z = clampCamera({ cx: 450, cy: 450, zoom: 2 }, W, H);
  const dragged = panBy(z, 100, 0, W, H);
  near(dragged.cx, 400);
}

// zoomAt keeps the anchored board point fixed under the pointer.
{
  let c = clampCamera({ cx: 400, cy: 500, zoom: 1.4 }, W, H);
  const before = screenToBoard(c, 600, 300, W, H);
  c = zoomAt(c, 1.9, 600, 300, W, H);
  const after = screenToBoard(c, 600, 300, W, H);
  near(before.x, after.x, 1e-6);
  near(before.y, after.y, 1e-6);
  near(c.zoom, 1.9);
  assert.equal(zoomAt(c, 50, 10, 10, W, H).zoom, ZOOM_MAX);
}

// Double-tap toggle: close at 1.6x centered on the tap, then back.
{
  const o = overviewCamera(W, H);
  const close = toggleOverviewClose(o, 450 + 100, 450 + 50, W, H);
  near(close.zoom, ZOOM_CLOSE);
  near(close.cx, 550);
  near(close.cy, 500);
  assert.equal(isOffDefault(close, W, H), true);
  const edge = toggleOverviewClose(o, 5, 5, W, H);
  near(edge.cx, W / 2 / ZOOM_CLOSE); // clamped to bounds
  const back = toggleOverviewClose(close, 100, 100, W, H);
  assert.equal(isOffDefault(back, W, H), false);
}

console.log("camera.test.ts ok");
