/**
 * Journey Enhanced Board (Beta) delta chips + space reactions (#374).
 * Pure timing / placement helpers plus a small DOM overlay controller.
 * Presentation only: never touches src/core state or RNG. Classic mode never
 * calls into it. Every element is pointer-events: none (see style.css).
 */
import {
  type Rect,
  insideRect,
  placeDice,
  rectsIntersect,
  rocketBox,
} from "./travelDice";
import {
  type BoardDeltas,
  type BoardDeltaChip,
  type BoardReaction,
  chipText,
} from "./boardDeltas";
import { createFxLedger } from "./fxLifecycle";

const MARGIN = 4;
const GAP = 6;

/** Base lifetime of a chip / reaction (ms, before Speed scaling): fades within ~1.2 s at Normal. */
export const FX_LIFE_BASE_MS = 1100;
/** Short fade used instead of rise / stamp motion under reduced motion. */
export const FX_FADE_BASE_MS = 140;
/** Stagger between rings of a monopoly sweep. */
export const SWEEP_STEP_BASE_MS = 90;

export interface FxPlan {
  /** Motion allowed (rise, stamp thud, sweep). False → static + short fade. */
  motion: boolean;
  /** Total time on screen (ms, scaled). 0 = until cleared (Instant). */
  lifeMs: number;
  /** Fade in / out (ms, scaled; 0 in Instant). */
  fadeMs: number;
  /** Per-ring sweep stagger (ms; 0 → all rings at once). */
  sweepStepMs: number;
}

export function fxPlan(
  animMs: (ms: number) => number,
  reducedMotion: boolean,
  instant: boolean,
): FxPlan {
  const motion = !reducedMotion && !instant;
  return {
    motion,
    lifeMs: instant ? 0 : animMs(FX_LIFE_BASE_MS),
    fadeMs: instant ? 0 : animMs(FX_FADE_BASE_MS),
    sweepStepMs: motion ? animMs(SWEEP_STEP_BASE_MS) : 0,
  };
}

// ---------------------------------------------------------------------------
// Placement
// ---------------------------------------------------------------------------

export interface FxAnchor {
  /** Node centre in stage CSS px. */
  x: number;
  y: number;
  /** Camera zoom * canvas->CSS scale at the node (drawn size). */
  scale: number;
  /** Rockets drawn on this node (shared-node cluster). */
  rockets: number;
}

export interface PlaceFxInput {
  stage: { w: number; h: number };
  anchor: FxAnchor;
  box: { w: number; h: number };
  /** Controls, telemetry, dice and already placed fx. */
  avoid: Rect[];
}

function clampIn(r: Rect, stage: { w: number; h: number }): Rect {
  return {
    ...r,
    x: Math.max(MARGIN, Math.min(stage.w - r.w - MARGIN, r.x)),
    y: Math.max(MARGIN, Math.min(stage.h - r.h - MARGIN, r.y)),
  };
}

/**
 * Pick a rect for a chip / badge on `anchor`. The rocket + label exclusion
 * box (scaled with zoom and the drawn shared-node cluster) is a hard rule:
 * each candidate is clamped into the stage first and rejected if the CLAMPED
 * rect touches it. Candidates hug the space (above, below, beside); if none is
 * clear of both the rocket and `avoid`, the closest rocket-clear spot wins.
 */
export function placeFx(inp: PlaceFxInput): Rect {
  const { stage, anchor, avoid } = inp;
  const { w, h } = inp.box;
  const stageRect: Rect = { x: 0, y: 0, w: stage.w, h: stage.h };
  const excl = rocketBox(anchor, anchor.scale, Math.max(1, anchor.rockets));
  const cx = anchor.x - w / 2;
  const above = excl.y - h - GAP;
  const below = excl.y + excl.h + GAP;
  const right = excl.x + excl.w + GAP;
  const left = excl.x - w - GAP;
  const midY = anchor.y - h / 2;
  const cands = [
    { x: cx, y: above },
    { x: cx, y: below },
    { x: right, y: midY },
    { x: left, y: midY },
    { x: right, y: above },
    { x: left, y: above },
    { x: right, y: below },
    { x: left, y: below },
  ];
  const hitsAvoid = (r: Rect) => avoid.some((b) => rectsIntersect(r, b));
  for (const c of cands) {
    const r = clampIn({ x: c.x, y: c.y, w, h }, stage);
    if (!insideRect(r, stageRect)) continue;
    if (!rectsIntersect(r, excl) && !hitsAvoid(r)) return r;
  }
  // Fall back to the shared dice grid scan (rocket-clear mandatory).
  return placeDice({
    stage,
    rocket: { x: anchor.x, y: anchor.y },
    scale: anchor.scale,
    rockets: Math.max(1, anchor.rockets),
    phonePortrait: false,
    avoid,
    box: inp.box,
  });
}

// ---------------------------------------------------------------------------
// Overlay controller (DOM, no game state)
// ---------------------------------------------------------------------------

export interface DeltaFxDeps {
  stage: HTMLElement;
  /** Stage-relative node geometry now; null if the node cannot be drawn. */
  anchorOf: (nodeId: string) => FxAnchor | null;
  /** Controls / telemetry / dice rects (stage-relative CSS px). */
  avoid: () => Rect[];
  plan: () => FxPlan;
  fmtMoney: (n: number) => string;
}

export interface ShowOpts {
  /** Which chips to show now (reactions always show with "arrive"). */
  when: "depart" | "arrive";
  /** Rockets drawn on a node at this moment (shared-node cluster size). */
  rocketsAt: (nodeId: string) => number;
  colorOf: (playerId: string) => string;
  /** Short owner label for stamps, optional. */
  systemName?: (systemId: string) => string;
}

type Item =
  | { type: "box"; el: HTMLElement; nodeId: string; rockets: number; w: number; h: number }
  | { type: "ring"; el: HTMLElement; nodeId: string; rockets: number; d: number };

export interface DeltaFx {
  show(d: BoardDeltas, o: ShowOpts): void;
  /** Re-anchor live items to the current camera / layout. */
  reposition(): void;
  /** Remove everything immediately (mode off, new game, restart). */
  clear(): void;
  /** New action starts: drop only Instant-held chips; timed ones finish their TTL. */
  actionStart(): void;
  active(): boolean;
}

export function createDeltaFx(deps: DeltaFxDeps): DeltaFx {
  let root: HTMLElement | null = null;
  let items: Item[] = [];
  let gen = 0;
  const ledger = createFxLedger<Item>();
  const timers = new Set<ReturnType<typeof setTimeout>>();

  function ensureRoot(): HTMLElement {
    if (!root) {
      root = document.createElement("div");
      root.className = "delta-fx";
      root.setAttribute("aria-hidden", "true");
      deps.stage.appendChild(root);
    }
    return root;
  }

  function stageSize(): { w: number; h: number } | null {
    const r = deps.stage.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { w: r.width, h: r.height } : null;
  }

  function layout(): void {
    const stage = stageSize();
    if (!stage) return;
    const avoid = deps.avoid().slice();
    for (const it of items) {
      const a = deps.anchorOf(it.nodeId);
      if (!a) {
        it.el.style.visibility = "hidden";
        continue;
      }
      it.el.style.visibility = "";
      if (it.type === "ring") {
        // Ring diameter tracks the drawn node size; centred, hollow.
        const d = it.d * Math.max(0.9, a.scale);
        it.el.style.width = it.el.style.height = `${d}px`;
        it.el.style.left = `${a.x - d / 2}px`;
        it.el.style.top = `${a.y - d / 2}px`;
        continue;
      }
      const r = placeFx({
        stage,
        anchor: { ...a, rockets: Math.max(a.rockets, it.rockets) },
        box: { w: it.w, h: it.h },
        avoid,
      });
      it.el.style.left = `${r.x}px`;
      it.el.style.top = `${r.y}px`;
      avoid.push(r);
    }
  }

  function clear(): void {
    gen++;
    for (const t of timers) clearTimeout(t);
    timers.clear();
    root?.remove();
    root = null;
    items = [];
    ledger.reset();
  }

  function actionStart(): void {
    const drop = ledger.actionStart();
    if (!drop.length) return;
    for (const it of drop) it.el.remove();
    items = items.filter((x) => !drop.includes(x));
    if (items.length === 0) {
      root?.remove();
      root = null;
    } else layout();
  }

  function addBox(
    cls: string,
    text: string,
    nodeId: string,
    rockets: number,
    plan: FxPlan,
    color?: string,
  ): HTMLElement {
    const el = document.createElement("div");
    el.className = `fx-box ${cls}`;
    el.textContent = text;
    if (color) el.style.setProperty("--fx-color", color);
    el.style.visibility = "hidden";
    ensureRoot().appendChild(el);
    decorate(el, plan);
    const w = el.offsetWidth || 72;
    const h = el.offsetHeight || 24;
    const it: Item = { type: "box", el, nodeId, rockets, w, h };
    items.push(it);
    ledger.add(it, plan.lifeMs <= 0);
    return el;
  }

  function addRing(
    cls: string,
    nodeId: string,
    rockets: number,
    plan: FxPlan,
    color: string,
    d: number,
    delayMs: number,
  ): void {
    const el = document.createElement("div");
    el.className = `fx-ring ${cls}`;
    el.style.setProperty("--fx-color", color);
    if (delayMs > 0) el.style.setProperty("--fx-delay", `${delayMs}ms`);
    ensureRoot().appendChild(el);
    decorate(el, plan);
    const it: Item = { type: "ring", el, nodeId, rockets, d };
    items.push(it);
    ledger.add(it, plan.lifeMs <= 0);
  }

  function decorate(el: HTMLElement, plan: FxPlan): void {
    el.style.setProperty("--fx-life", `${plan.lifeMs}ms`);
    el.style.setProperty("--fx-fade", `${plan.fadeMs}ms`);
    el.classList.add(plan.motion ? "fx-motion" : "fx-static");
    if (plan.lifeMs <= 0) el.classList.add("fx-hold");
  }

  function chipClass(c: BoardDeltaChip): string {
    if (c.kind === "elimination") return "delta-chip out";
    return `delta-chip ${c.amount < 0 ? "loss" : "gain"} ${c.resource}`;
  }

  function reactionItems(
    r: BoardReaction,
    o: ShowOpts,
    plan: FxPlan,
  ): void {
    const color = o.colorOf(r.ownerId);
    if (r.kind === "claim") {
      const rockets = o.rocketsAt(r.nodeId);
      addBox("board-stamp", "CLAIMED", r.nodeId, rockets, plan, color);
      addRing("halo", r.nodeId, rockets, plan, color, 96, 0);
    } else if (r.kind === "depot") {
      addBox("board-depot", "\u25BC DEPOT", r.nodeId, o.rocketsAt(r.nodeId), plan, color);
    } else {
      const name = o.systemName?.(r.systemId) ?? r.systemId;
      const last = r.nodeIds[r.nodeIds.length - 1]!;
      addBox(
        "board-monopoly",
        `${name.toUpperCase()} MONOPOLY`,
        last,
        o.rocketsAt(last),
        plan,
        color,
      );
      r.nodeIds.forEach((id, i) => {
        addRing("sweep", id, o.rocketsAt(id), plan, color, 80, i * plan.sweepStepMs);
      });
    }
  }

  function show(d: BoardDeltas, o: ShowOpts): void {
    if (!stageSize()) return;
    const plan = deps.plan();
    const before = items.length;
    for (const c of d.chips) {
      if (c.when !== o.when) continue;
      addBox(
        chipClass(c),
        chipText(c, deps.fmtMoney),
        c.nodeId,
        o.rocketsAt(c.nodeId),
        plan,
        o.colorOf(c.playerId),
      );
    }
    if (o.when === "arrive") for (const r of d.reactions) reactionItems(r, o, plan);
    if (items.length === before) return;
    layout();
    if (plan.lifeMs > 0) {
      const my = gen;
      const mine = items.slice(before);
      // Sweep rings start late; keep them up for their own delay + the life.
      const tail = plan.sweepStepMs * Math.max(0, mine.length - 1);
      const t = setTimeout(() => {
        timers.delete(t);
        if (gen !== my) return;
        for (const it of mine) it.el.remove();
        ledger.expire(mine);
        items = items.filter((x) => !mine.includes(x));
        if (items.length === 0) {
          root?.remove();
          root = null;
        } else {
          layout();
        }
      }, plan.lifeMs + tail);
      timers.add(t);
    }
  }

  return {
    show,
    reposition: () => {
      if (items.length) layout();
    },
    clear,
    actionStart,
    active: () => items.length > 0,
  };
}
