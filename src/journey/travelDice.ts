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
export const DICE_BOX = { w: 168, h: 76 } as const;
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

/** Box around a rocket token + its label, in stage CSS px. */
export function rocketBox(c: { x: number; y: number }): Rect {
  return { x: c.x - 34, y: c.y - 26, w: 68, h: 74 };
}

export interface PlaceInput {
  stage: { w: number; h: number };
  /** Active rocket centre in stage CSS px (null → top-center only). */
  rocket: { x: number; y: number } | null;
  /** Phone portrait: dice go top-center of the stage. */
  phonePortrait: boolean;
  /** Stage-relative rects the dice must not cover (chips, buttons, telemetry). */
  avoid: Rect[];
  box?: { w: number; h: number };
}

function clampIn(r: Rect, stage: { w: number; h: number }): Rect {
  return {
    ...r,
    x: Math.max(MARGIN, Math.min(stage.w - r.w - MARGIN, r.x)),
    y: Math.max(MARGIN, Math.min(stage.h - r.h - MARGIN, r.y)),
  };
}

/**
 * Pick the dice rect (stage CSS px). Candidates are tried in order; the first
 * that is fully inside the stage and clear of the rocket + avoid rects wins.
 * Always returns an in-stage rect (best effort if every candidate collides).
 */
export function placeDice(inp: PlaceInput): Rect {
  const { stage, rocket, phonePortrait, avoid } = inp;
  const { w, h } = inp.box ?? DICE_BOX;
  const stageRect: Rect = { x: 0, y: 0, w: stage.w, h: stage.h };
  const blockers = [...avoid];
  if (rocket) blockers.push(rocketBox(rocket));
  const topCenter = { x: (stage.w - w) / 2, y: MARGIN };
  const cands: { x: number; y: number }[] = [];
  if (phonePortrait || !rocket) {
    cands.push(topCenter);
    // Slide down / sideways only if the rocket sits under the top-center slot.
    for (const dy of [0, 56, 112]) {
      cands.push({ x: topCenter.x, y: MARGIN + dy });
    }
    cands.push({ x: MARGIN, y: MARGIN }, { x: stage.w - w - MARGIN, y: MARGIN });
  } else {
    const gap = 10;
    const rb = rocketBox(rocket);
    // above, below, right, left of the rocket box, then top-center.
    cands.push(
      { x: rocket.x - w / 2, y: rb.y - h - gap },
      { x: rocket.x - w / 2, y: rb.y + rb.h + gap },
      { x: rb.x + rb.w + gap, y: rocket.y - h / 2 },
      { x: rb.x - w - gap, y: rocket.y - h / 2 },
      topCenter,
    );
  }
  let fallback: Rect | null = null;
  for (const c of cands) {
    const r = clampIn({ x: c.x, y: c.y, w, h }, stage);
    if (!insideRect(r, stageRect)) continue;
    fallback ??= r;
    if (!blockers.some((b) => rectsIntersect(r, b))) return r;
  }
  return fallback ?? clampIn({ x: 0, y: 0, w, h }, stage);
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

  function clear(): void {
    gen++;
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = null;
    root?.remove();
    root = null;
    els = null;
    finalRoll = null;
    settled = true;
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
    const r = placeDice(inp);
    root = document.createElement("div");
    root.className = "travel-dice";
    root.setAttribute("aria-hidden", "true");
    root.style.left = `${r.x}px`;
    root.style.top = `${r.y}px`;
    root.style.width = `${r.w}px`;
    root.style.height = `${r.h}px`;
    root.style.setProperty("--travel-dice-fade", `${plan.fadeMs}ms`);
    if (!plan.tumble && plan.fadeMs > 0) root.classList.add("fade");
    const a = document.createElement("div");
    const b = document.createElement("div");
    a.className = b.className = "die";
    const total = document.createElement("div");
    total.className = "travel-dice-total";
    total.textContent = `= ${final.total}`;
    root.append(a, b, total);
    deps.stage.appendChild(root);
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

  return { show, settleNow, clear, active: () => root !== null };
}
