/**
 * Journey Enhanced Board (Beta) (#371): opt-in mode + manual camera controls.
 * Presentation only. Never touches src/core state or RNG.
 */
import {
  type Camera,
  clampCamera,
  isOffDefault,
  lerpCamera,
  overviewCamera,
  panBy,
  screenToBoard,
  toggleOverviewClose,
  zoomAt,
} from "./camera";
import { createManualPause } from "./cameraBeats";

export type JourneyBoardMode = "classic" | "enhanced";
export const JOURNEY_BOARD_MODE_KEY = "heliopoly.journey-board-mode";

export function loadBoardMode(): JourneyBoardMode {
  try {
    return localStorage.getItem(JOURNEY_BOARD_MODE_KEY) === "enhanced"
      ? "enhanced"
      : "classic";
  } catch {
    return "classic";
  }
}

export function saveBoardMode(m: JourneyBoardMode): void {
  try {
    localStorage.setItem(JOURNEY_BOARD_MODE_KEY, m);
  } catch {
    /* private mode */
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

const GLIDE_MS = 320;
const DRAG_SLOP_PX = 6;
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_PX = 30;

export interface EnhancedBoardDeps {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  recenterBtn: HTMLElement;
  /** Repaint the board (Journey drawBoard). */
  redraw: () => void;
  /** Header Speed scaling; 0 = cut straight to the end state. */
  animMs: (baseMs: number) => number;
}

export interface EnhancedBoard {
  enabled(): boolean;
  setMode(m: JourneyBoardMode): void;
  /** Camera for drawBoard; null when Classic (draw exactly as before). */
  camera(): Camera | null;
  /** Canvas pixel -> board space (identity when Classic). */
  screenToBoard(sx: number, sy: number): { x: number; y: number };
  /** True right after a drag/pinch so the trailing click is ignored. */
  consumeSuppressedClick(): boolean;
  recenter(): void;
  /** Auto-camera (#372): glide to `to` over `ms` (0 = cut). No-op in Classic. */
  moveCamera(to: Camera, ms: number): void;
  /** True after a manual pan/zoom until the next turn or Recenter. */
  manualPaused(): boolean;
  /** New turn began: re-enable auto camera. */
  turnStart(): void;
}

export function createEnhancedBoard(deps: EnhancedBoardDeps): EnhancedBoard {
  const { canvas, stage, recenterBtn, redraw, animMs } = deps;
  let mode: JourneyBoardMode = loadBoardMode();
  let cam: Camera = overviewCamera(canvas.width, canvas.height);
  let raf = 0;
  let suppressClick = false;
  const pause = createManualPause();

  const pointers = new Map<number, { x: number; y: number }>();
  let dragMoved = false;
  let pinchDist = 0;
  let lastTap: { t: number; x: number; y: number } | null = null;

  const dims = () => ({ w: canvas.width, h: canvas.height });

  function toCanvas(clientX: number, clientY: number) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) * (canvas.width / r.width),
      y: (clientY - r.top) * (canvas.height / r.height),
    };
  }

  function syncUi(): void {
    const { w, h } = dims();
    if (mode === "enhanced") stage.setAttribute("data-journey-board", "enhanced");
    else stage.removeAttribute("data-journey-board");
    recenterBtn.classList.toggle(
      "hidden",
      !(mode === "enhanced" && isOffDefault(cam, w, h)),
    );
  }

  function stopGlide(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /** Move camera to `to`; glides unless Speed is Instant or reduced motion. */
  function goTo(to: Camera, animate: boolean): void {
    glide(to, animate ? animMs(GLIDE_MS) : 0);
  }

  /** Glide over an already Speed-scaled `ms`; reduced motion cuts. */
  function glide(to: Camera, rawMs: number): void {
    const { w, h } = dims();
    to = clampCamera(to, w, h);
    stopGlide();
    const ms = !prefersReducedMotion() ? rawMs : 0;
    if (ms <= 0) {
      cam = to;
      syncUi();
      redraw();
      return;
    }
    const from = cam;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = 1 - (1 - t) ** 3;
      cam = lerpCamera(from, to, e);
      syncUi();
      redraw();
      raf = t < 1 ? requestAnimationFrame(step) : 0; // render only while animating
    };
    raf = requestAnimationFrame(step);
  }

  function setMode(m: JourneyBoardMode): void {
    if (m === mode) return;
    mode = m;
    saveBoardMode(m);
    stopGlide();
    pointers.clear();
    const { w, h } = dims();
    cam = overviewCamera(w, h);
    pause.turnStart();
    canvas.style.touchAction = m === "enhanced" ? "none" : "";
    syncUi();
    redraw();
  }

  function recenter(): void {
    pause.recenter();
    const { w, h } = dims();
    goTo(overviewCamera(w, h), true);
  }

  function manual(next: Camera): void {
    pause.manual();
    stopGlide();
    cam = next;
    syncUi();
    redraw();
  }

  canvas.addEventListener("pointerdown", (ev) => {
    if (mode !== "enhanced") return;
    stopGlide();
    suppressClick = false;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 1) dragMoved = false;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      dragMoved = true;
    }
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
  });

  canvas.addEventListener("pointermove", (ev) => {
    if (mode !== "enhanced") return;
    const prev = pointers.get(ev.pointerId);
    if (!prev) return;
    const { w, h } = dims();
    const rect = canvas.getBoundingClientRect();
    const k = canvas.width / rect.width;
    if (pointers.size === 1) {
      const dx = ev.clientX - prev.x;
      const dy = ev.clientY - prev.y;
      if (!dragMoved && Math.hypot(dx, dy) < DRAG_SLOP_PX) return;
      dragMoved = true;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (cam.zoom > 1) manual(panBy(cam, dx * k, dy * k, w, h));
    } else if (pointers.size === 2) {
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinchDist > 0 && dist > 0) {
        const mid = toCanvas((a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
        manual(zoomAt(cam, cam.zoom * (dist / pinchDist), mid.x, mid.y, w, h));
      }
      pinchDist = dist;
    }
  });

  function endPointer(ev: PointerEvent): void {
    if (mode !== "enhanced" || !pointers.has(ev.pointerId)) return;
    const wasSingle = pointers.size === 1;
    pointers.delete(ev.pointerId);
    pinchDist = 0;
    if (dragMoved) {
      suppressClick = true;
      lastTap = null;
      if (pointers.size === 0) dragMoved = false;
      return;
    }
    if (!wasSingle || ev.type === "pointercancel") return;
    const now = performance.now();
    const p = toCanvas(ev.clientX, ev.clientY);
    if (
      lastTap &&
      now - lastTap.t < DOUBLE_TAP_MS &&
      Math.hypot(ev.clientX - lastTap.x, ev.clientY - lastTap.y) < DOUBLE_TAP_PX
    ) {
      lastTap = null;
      pause.manual();
      const { w, h } = dims();
      goTo(toggleOverviewClose(cam, p.x, p.y, w, h), true);
    } else {
      lastTap = { t: now, x: ev.clientX, y: ev.clientY };
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  canvas.addEventListener(
    "wheel",
    (ev) => {
      if (mode !== "enhanced") return;
      ev.preventDefault();
      const p = toCanvas(ev.clientX, ev.clientY);
      const { w, h } = dims();
      manual(zoomAt(cam, cam.zoom * Math.exp(-ev.deltaY * 0.0015), p.x, p.y, w, h));
    },
    { passive: false },
  );

  recenterBtn.addEventListener("click", recenter);

  // Keep the camera valid if the canvas backing size changes.
  canvas.style.touchAction = mode === "enhanced" ? "none" : "";
  syncUi();

  return {
    enabled: () => mode === "enhanced",
    setMode,
    camera: () => (mode === "enhanced" ? cam : null),
    screenToBoard(sx, sy) {
      if (mode !== "enhanced") return { x: sx, y: sy };
      const { w, h } = dims();
      return screenToBoard(cam, sx, sy, w, h);
    },
    consumeSuppressedClick() {
      const s = suppressClick;
      suppressClick = false;
      return s;
    },
    recenter,
    moveCamera(to, ms) {
      if (mode !== "enhanced") return;
      glide(to, ms);
    },
    manualPaused: () => pause.paused(),
    turnStart: () => pause.turnStart(),
  };
}
