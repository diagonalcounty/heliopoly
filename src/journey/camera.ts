/**
 * Journey Enhanced Board camera (#371). Pure math: no DOM, no game state.
 * Camera = the board-space point shown at the canvas center, plus a zoom.
 * screen = (board - c) * zoom + size / 2
 */

export interface Camera {
  cx: number;
  cy: number;
  zoom: number;
}

export const ZOOM_MIN = 1.0;
export const ZOOM_MAX = 2.2;
/** Double-tap "close" zoom. */
export const ZOOM_CLOSE = 1.6;

export function overviewCamera(w: number, h: number): Camera {
  return { cx: w / 2, cy: h / 2, zoom: 1 };
}

/** Clamp zoom to range and pan so the view never leaves the board. */
export function clampCamera(c: Camera, w: number, h: number): Camera {
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.zoom));
  const halfW = w / 2 / zoom;
  const halfH = h / 2 / zoom;
  return {
    zoom,
    cx: Math.min(w - halfW, Math.max(halfW, c.cx)),
    cy: Math.min(h - halfH, Math.max(halfH, c.cy)),
  };
}

/** Canvas (screen) pixel -> board space (the coordinates Classic draws in). */
export function screenToBoard(
  c: Camera,
  sx: number,
  sy: number,
  w: number,
  h: number,
): { x: number; y: number } {
  return { x: (sx - w / 2) / c.zoom + c.cx, y: (sy - h / 2) / c.zoom + c.cy };
}

/** Board space -> canvas pixel (inverse of screenToBoard). */
export function boardToScreen(
  c: Camera,
  x: number,
  y: number,
  w: number,
  h: number,
): { x: number; y: number } {
  return { x: (x - c.cx) * c.zoom + w / 2, y: (y - c.cy) * c.zoom + h / 2 };
}

/** Pan by a screen-pixel delta (content follows the finger). */
export function panBy(
  c: Camera,
  dxScreen: number,
  dyScreen: number,
  w: number,
  h: number,
): Camera {
  return clampCamera(
    { ...c, cx: c.cx - dxScreen / c.zoom, cy: c.cy - dyScreen / c.zoom },
    w,
    h,
  );
}

/** Zoom to `zoom`, keeping the board point under (sx, sy) fixed on screen. */
export function zoomAt(
  c: Camera,
  zoom: number,
  sx: number,
  sy: number,
  w: number,
  h: number,
): Camera {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  const p = screenToBoard(c, sx, sy, w, h);
  return clampCamera(
    { zoom: z, cx: p.x - (sx - w / 2) / z, cy: p.y - (sy - h / 2) / z },
    w,
    h,
  );
}

/** Double-tap: overview -> close (1.6x on the tapped point); otherwise back to overview. */
export function toggleOverviewClose(
  c: Camera,
  sx: number,
  sy: number,
  w: number,
  h: number,
): Camera {
  if (c.zoom > ZOOM_MIN + 0.05) return overviewCamera(w, h);
  const p = screenToBoard(c, sx, sy, w, h);
  // Center on the tapped point (clamped to board bounds).
  return clampCamera({ zoom: ZOOM_CLOSE, cx: p.x, cy: p.y }, w, h);
}

export function isOffDefault(c: Camera, w: number, h: number): boolean {
  return (
    Math.abs(c.zoom - 1) > 1e-3 ||
    Math.abs(c.cx - w / 2) > 0.5 ||
    Math.abs(c.cy - h / 2) > 0.5
  );
}

export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  return {
    cx: a.cx + (b.cx - a.cx) * t,
    cy: a.cy + (b.cy - a.cy) * t,
    zoom: a.zoom + (b.zoom - a.zoom) * t,
  };
}
