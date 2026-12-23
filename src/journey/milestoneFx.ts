/**
 * DOM overlay for Journey milestones (#376): Earth rotation flourish and win
 * celebration. Every element is pointer-events: none (see style.css) so the
 * end screen and board buttons stay clickable. Presentation only.
 */
import type { MilestonePlan } from "./milestones";

export interface MilestoneFxDeps {
  stage: HTMLElement;
  /** Node centre in stage CSS px, or null if it cannot be drawn. */
  anchorOf: (nodeId: string) => { x: number; y: number; scale: number } | null;
}

export interface MilestoneFx {
  flourish(nodeId: string, plan: MilestonePlan, color: string): void;
  celebrate(plan: MilestonePlan, color: string): void;
  /** Reposition the Earth flourish after a camera move. */
  reposition(): void;
  /** Remove only the win celebration overlay (end screen hidden). */
  clearCelebration(): void;
  /** Toggle-off / New Game / restart / reduced-motion change: remove everything. */
  clear(): void;
  active(): boolean;
}

export function createMilestoneFx(deps: MilestoneFxDeps): MilestoneFx {
  let root: HTMLElement | null = null;
  /** Win celebration lives on <body> so it sits above the #end-root backdrop. */
  let winRoot: HTMLElement | null = null;
  let anchored: { el: HTMLElement; nodeId: string } | null = null;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const winTimers = new Set<ReturnType<typeof setTimeout>>();

  function ensureRoot(): HTMLElement {
    if (!root) {
      root = document.createElement("div");
      root.className = "milestone-fx";
      root.setAttribute("aria-hidden", "true");
      deps.stage.appendChild(root);
    }
    return root;
  }

  function ensureWinRoot(): HTMLElement {
    if (!winRoot) {
      winRoot = document.createElement("div");
      winRoot.className = "milestone-fx milestone-fx-win";
      winRoot.setAttribute("aria-hidden", "true");
      document.body.appendChild(winRoot);
    }
    return winRoot;
  }

  function clearCelebration(): void {
    for (const t of winTimers) clearTimeout(t);
    winTimers.clear();
    winRoot?.remove();
    winRoot = null;
  }

  function later(ms: number, fn: () => void): void {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  }

  function drop(el: HTMLElement): void {
    el.remove();
    if (anchored?.el === el) anchored = null;
    if (root && !root.childElementCount) {
      root.remove();
      root = null;
    }
  }

  function place(): void {
    if (!anchored) return;
    const a = deps.anchorOf(anchored.nodeId);
    if (!a) {
      anchored.el.style.visibility = "hidden";
      return;
    }
    anchored.el.style.visibility = "";
    anchored.el.style.left = `${a.x}px`;
    anchored.el.style.top = `${a.y}px`;
    anchored.el.style.setProperty("--ms-scale", String(Math.max(0.9, a.scale)));
  }

  function flourish(nodeId: string, plan: MilestonePlan, color: string): void {
    if (plan.mode === "none") return;
    if (anchored) drop(anchored.el);
    const el = document.createElement("div");
    el.className = "milestone-flourish";
    el.style.setProperty("--ms-color", color);
    if (plan.mode === "animated") {
      el.classList.add("ms-motion");
      el.style.setProperty("--ms-ms", `${plan.ms}ms`);
    } else {
      el.classList.add("ms-static");
    }
    ensureRoot().appendChild(el);
    anchored = { el, nodeId };
    place();
    later(plan.mode === "animated" ? plan.ms : plan.staticHoldMs, () => drop(el));
  }

  function celebrate(plan: MilestonePlan, color: string): void {
    if (plan.mode === "none") return;
    clearCelebration();
    const host = ensureWinRoot();
    const el = document.createElement("div");
    el.className = "milestone-celebrate";
    el.style.setProperty("--ms-color", color);
    if (plan.mode === "animated") {
      el.classList.add("ms-motion");
      el.style.setProperty("--ms-ms", `${plan.ms}ms`);
      for (let i = 0; i < plan.particles; i++) {
        const p = document.createElement("span");
        p.className = "ms-particle";
        // Deterministic spread; no RNG so presentation never touches game state.
        const f = i / plan.particles;
        p.style.setProperty("--ms-x", `${Math.round(f * 100)}%`);
        p.style.setProperty("--ms-dx", `${Math.round(Math.sin(i * 2.3) * 40)}px`);
        p.style.setProperty("--ms-delay", `${Math.round(((i * 37) % 60) * plan.ms / 300)}ms`);
        p.style.setProperty("--ms-hue", String((i * 47) % 360));
        el.appendChild(p);
      }
    } else {
      el.classList.add("ms-static");
    }
    host.appendChild(el);
    const t = setTimeout(
      clearCelebration,
      plan.mode === "animated" ? plan.ms : plan.staticHoldMs,
    );
    winTimers.add(t);
  }

  function clear(): void {
    clearCelebration();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    root?.remove();
    root = null;
    anchored = null;
  }

  return { flourish, celebrate, reposition: place, clearCelebration, clear, active: () => root !== null };
}
