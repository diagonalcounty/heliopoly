/**
 * Journey Enhanced Board (Beta) travel dice (#378).
 * Pure placement / timing helpers plus a tiny overlay controller. The dice
 * reuse the Gravity Duel die art (.die / .rolling / setDie / animateDicePair);
 * this module only decides WHERE they sit and WHEN they run. Presentation only:
 * never touches src/core state or RNG. Classic mode never calls into it.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Overlay footprint (two 52px dice + gap + total chip), CSS px. */
export const DICE_BOX = { w: 172, h: 56 } as const;
const MARGIN = 6;

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function insideRect(inner: Rect, outer: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

/**
 * Exclusion box around the active rocket's node, in stage CSS px: the whole
 * shared-node rocket cluster (ring radius 18 board px + token) plus the
 * planet/rocket label under the node. `scale` = camera zoom * canvas->CSS
 * ratio, so the box tracks what is actually drawn.
 */
export function rocketBox(
  c: { x: number; y: number },
  scale = 1,
  rockets = 1,
): Rect {
  const s = Math.max(0.9, scale);
  const ring = rockets > 1 ? 18 : 0;
  const halfW = (Math.max(ring + 24, 28) + (rockets > 1 ? 16 : 6)) * s;
  // Planet/rocket label hangs under the node; keep clear of its full width.
  const labelHalfW = 52 * s;
  const w = Math.max(halfW, labelHalfW) * 2;
  const up = (ring + 28) * s;
  const down = (ring + 62) * s;
  return { x: c.x - w / 2, y: c.y - up, w, h: up + down };
}

export interface PlaceInput {
  stage: { w: number; h: number };
  /** Active rocket centre in stage CSS px (null → top-center only). */
  rocket: { x: number; y: number } | null;
  /** Camera zoom * canvas->CSS scale at the rocket (default 1). */
  scale?: number;
  /** Rockets sharing the active node (default 1). */
  rockets?: number;
  /** Phone portrait: dice go top-center of the stage. */
  phonePortrait: boolean;
  /** Stage-relative rects the dice must not cover (chips, buttons, telemetry). */
  avoid: Rect[];
  /** Measured overlay size (dice + gap + total chip). */
  box?: { w: number; h: number };
}

function clampIn(r: Rect, stage: { w: number; h: number }): Rect {
  return {
    ...r,
    x: Math.max(MARGIN, Math.min(stage.w - r.w - MARGIN, r.x)),
    y: Math.max(MARGIN, Math.min(stage.h - r.h - MARGIN, r.y)),
  };
}

function overlapArea(a: Rect, b: Rect): number {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return x > 0 && y > 0 ? x * y : 0;
}

/**
 * Pick the dice rect (stage CSS px) for the FULL dice + total-chip box.
 * Rocket/cluster/label exclusion is a hard rule: every candidate is clamped
 * into the stage first and rejected if the clamped box touches it. Ordered
 * near candidates are tried (also requiring clear of avoid rects); then a grid
 * scan picks the closest rocket-clear spot (avoid-clear preferred). Only if no
 * rocket-clear spot exists at all (absurdly small stage) is the least-overlap
 * box returned.
 */
export function placeDice(inp: PlaceInput): Rect {
  const { stage, rocket, phonePortrait, avoid } = inp;
  const { w, h } = inp.box ?? DICE_BOX;
  const stageRect: Rect = { x: 0, y: 0, w: stage.w, h: stage.h };
  const excl = rocket ? rocketBox(rocket, inp.scale ?? 1, inp.rockets ?? 1) : null;
  const topCenter = { x: (stage.w - w) / 2, y: MARGIN };
  const cands: { x: number; y: number }[] = [];
  if (phonePortrait || !rocket || !excl) {
    for (const dy of [0, 56, 112]) {
      cands.push({ x: topCenter.x, y: MARGIN + dy });
    }
    cands.push({ x: MARGIN, y: MARGIN }, { x: stage.w - w - MARGIN, y: MARGIN });
  } else {
    const gap = 8;
    const right = excl.x + excl.w + gap;
    const left = excl.x - w - gap;
    const below = excl.y + excl.h + gap;
    const above = excl.y - h - gap;
    const midY = rocket.y - h / 2;
    cands.push(
      { x: right, y: below },
      { x: left, y: below },
      { x: right, y: midY },
      { x: left, y: midY },
      { x: rocket.x - w / 2, y: below },
      { x: right, y: above },
      { x: left, y: above },
      { x: rocket.x - w / 2, y: above },
      topCenter,
    );
  }
  const hitsRocket = (r: Rect): boolean => !!excl && rectsIntersect(r, excl);
  const hitsAvoid = (r: Rect): boolean => avoid.some((b) => rectsIntersect(r, b));
  for (const c of cands) {
    const r = clampIn({ x: c.x, y: c.y, w, h }, stage);
    if (!insideRect(r, stageRect)) continue;
    if (!hitsRocket(r) && !hitsAvoid(r)) return r;
  }
  // Grid scan: rocket-clear is mandatory; prefer avoid-clear, then closest.
  const cx = rocket ? rocket.x : stage.w / 2;
  const cy = rocket ? rocket.y : MARGIN;
  let best: { r: Rect; score: number } | null = null;
  let least: { r: Rect; area: number } | null = null;
  const step = 12;
  for (let y = MARGIN; y <= stage.h - h - MARGIN + 0.01; y += step) {
    for (let x = MARGIN; x <= stage.w - w - MARGIN + 0.01; x += step) {
      const r: Rect = { x, y, w, h };
      if (excl && overlapArea(r, excl) > 0) {
        const a = overlapArea(r, excl);
        if (!least || a < least.area) least = { r, area: a };
        continue;
      }
      const d = Math.hypot(x + w / 2 - cx, y + h / 2 - cy);
      const score = d + (hitsAvoid(r) ? 1e6 : 0);
      if (!best || score < best.score) best = { r, score };
    }
  }
  if (best) return best.r;
  return least?.r ?? clampIn({ x: 0, y: 0, w, h }, stage);
}

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

export interface DicePlan {
  /** Run the tumble (false → static final faces). */
  tumble: boolean;
  /**
   * How long the settled dice + total stay up (ms, scaled). 0 = until cleared
   * (Instant has no scaled time, so the end state persists until the move,
   * the next roll, or Enhanced turning off clears it).
   */
  holdMs: number;
  /** Short fade in/out used instead of tumble (ms, scaled; 0 in Instant). */
  fadeMs: number;
}

/** Base durations (before Speed scaling). */
export const DICE_HOLD_BASE_MS = 1400;
export const DICE_FADE_BASE_MS = 140;

export function dicePlan(
  animMs: (ms: number) => number,
  reducedMotion: boolean,
  instant: boolean,
): DicePlan {
  const staticOnly = reducedMotion || instant;
  return {
    tumble: !staticOnly,
    holdMs: instant ? 0 : animMs(DICE_HOLD_BASE_MS),
    fadeMs: instant ? 0 : animMs(DICE_FADE_BASE_MS),
  };
}

// ---------------------------------------------------------------------------
// Overlay controller (DOM, no game state)
// ---------------------------------------------------------------------------

export interface TravelDiceDeps {
  stage: HTMLElement;
  /** Compute placement inputs fresh each show (camera/zoom may change). */
  place: () => PlaceInput | null;
  /** Reuse of the duel die art + tumble; resolves when settled. */
  animate: (
    d1: HTMLElement,
    d2: HTMLElement,
    final: { d1: number; d2: number },
    shouldStop: () => boolean,
  ) => Promise<void>;
  setDie: (el: HTMLElement, v: number, rolling: boolean) => void;
  plan: () => DicePlan;
}

export interface TravelDice {
  /** Show + tumble + settle. Resolves when settled (or immediately if static). */
  show(final: { d1: number; d2: number; total: number }): Promise<void>;
  /** Snap to final faces now (move is starting). Overlay stays, then clears. */
  settleNow(): void;
  /** Re-anchor to the live camera/rocket (call on camera/redraw while active). */
  reposition(): void;
  /** Remove the overlay immediately (mode off, new turn, ...). */
  clear(): void;
  active(): boolean;
}

export function createTravelDice(deps: TravelDiceDeps): TravelDice {
  let root: HTMLElement | null = null;
  let gen = 0;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;
  let finalRoll: { d1: number; d2: number; total: number } | null = null;
  let els: { a: HTMLElement; b: HTMLElement } | null = null;
  let settled = true;
  let measured: { w: number; h: number } | null = null;

  function applyRect(r: Rect): void {
    if (!root) return;
    root.style.left = `${r.x}px`;
    root.style.top = `${r.y}px`;
  }

  function reposition(): void {
    if (!root) return;
    const inp = deps.place();
    if (!inp) return;
    applyRect(placeDice({ ...inp, box: measured ?? undefined }));
  }

  function clear(): void {
    gen++;
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = null;
    root?.remove();
    root = null;
    els = null;
    finalRoll = null;
    settled = true;
    measured = null;
  }

  function settleNow(): void {
    if (!root || !els || !finalRoll || settled) return;
    deps.setDie(els.a, finalRoll.d1, false);
    deps.setDie(els.b, finalRoll.d2, false);
    root.classList.add("settled");
    settled = true;
  }

  async function show(final: { d1: number; d2: number; total: number }): Promise<void> {
    clear();
    const inp = deps.place();
    if (!inp) return;
    const my = ++gen;
    const plan = deps.plan();
    root = document.createElement("div");
    root.className = "travel-dice";
    root.setAttribute("aria-hidden", "true");
    root.style.setProperty("--travel-dice-fade", `${plan.fadeMs}ms`);
    if (!plan.tumble && plan.fadeMs > 0) root.classList.add("fade");
    const a = document.createElement("div");
    const b = document.createElement("div");
    a.className = b.className = "die";
    const total = document.createElement("div");
    total.className = "travel-dice-total";
    total.textContent = `= ${final.total}`;
    root.append(a, b, total);
    root.style.visibility = "hidden";
    deps.stage.appendChild(root);
    // Measure the real rendered overlay (dice + gap + total chip) and place that.
    const mw = root.offsetWidth;
    const mh = root.offsetHeight;
    measured = mw > 0 && mh > 0 ? { w: mw, h: mh } : { ...DICE_BOX };
    applyRect(placeDice({ ...inp, box: measured }));
    root.style.visibility = "";
    els = { a, b };
    finalRoll = final;
    settled = false;
    if (plan.tumble) {
      await deps.animate(a, b, final, () => gen !== my || settled);
      if (gen !== my) return;
    }
    deps.setDie(a, final.d1, false);
    deps.setDie(b, final.d2, false);
    root.classList.add("settled");
    settled = true;
    const node = root;
    if (plan.holdMs > 0) {
      hideTimer = setTimeout(() => {
        if (gen === my && root === node) clear();
      }, plan.holdMs);
    }
  }

  return { show, settleNow, reposition, clear, active: () => root !== null };
}
