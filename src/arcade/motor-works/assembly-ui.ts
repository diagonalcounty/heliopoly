/**
 * Rocket Assembly Orientation Intro UI (#398 / #411).
 * Markup, drag/tap placement, and first-load drag hint. No factory rules.
 */
import {
  ASSEMBLY_PARTS,
  ASSEMBLY_STAGE_HINT,
  ASSEMBLY_SUMMARY,
  assemblyDropLabel,
  assemblyPart,
  flowLitThrough,
  isAssemblyComplete,
  isAssemblyPartId,
  type AssemblyPartId,
  type AssemblyState,
} from "./assembly";

const NEARBY_PX = 132;
const DRAG_THRESHOLD_SQ = 64;

export interface AssemblyScreenModel {
  assembly: AssemblyState;
  status: string;
  doneLabel: string;
  hintVisible: boolean;
}

export function assemblyBlueprintSvg(): string {
  return `
    <svg class="mw-assembly-svg" viewBox="0 0 240 420" aria-hidden="true">
      <defs>
        <pattern id="mw-assembly-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#1b3a5a" stroke-width="0.6" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="240" height="420" fill="#071526" />
      <rect x="0" y="0" width="240" height="420" fill="url(#mw-assembly-grid)" />
      <path d="M78 28 h84 v36 h18 v52 h-18 v28 h28 v78 h-28 v36 h22 l18 92 h-124 l18-92 h22 v-36 h-28 v-78 h28 v-28 h-18 v-52 h18 z"
        fill="none" stroke="#6ec8ff" stroke-width="1.6" />
      <circle cx="120" cy="52" r="16" fill="none" stroke="#8fd4ff" stroke-width="1.2" />
      <path d="M104 118 h32 M108 128 h24" fill="none" stroke="#8fd4ff" stroke-width="1.2" />
      <rect x="92" y="168" width="56" height="64" rx="4" fill="none" stroke="#8fd4ff" stroke-width="1.2" />
      <path d="M96 268 h48 l14 78 h-76 z" fill="none" stroke="#8fd4ff" stroke-width="1.2" />
      <text x="12" y="18" fill="#6ec8ff" font-size="9" letter-spacing="1.2">FIG. A · MOTOR CUTAWAY</text>
    </svg>
  `;
}

export function assemblyDragHintMarkup(visible: boolean): string {
  if (!visible) return "";
  return `<div class="mw-assembly-drag-hint" id="mw-assembly-drag-hint" aria-hidden="true">
    <div class="mw-assembly-drag-hint-ghost">
      <span class="mw-assembly-grip">⋮⋮</span>
      <span>Turbopump</span>
    </div>
    <div class="mw-assembly-drag-hint-pointer"></div>
  </div>`;
}

export function assemblyScreenHtml(model: AssemblyScreenModel): string {
  const { assembly, status, doneLabel, hintVisible } = model;
  const complete = isAssemblyComplete(assembly);
  const showHint = hintVisible && !complete;
  return `
      <div class="mw-shell mw-assembly">
        <header class="mw-top">
          <p class="mw-kicker">Arcade · Motor Works</p>
          <div class="mw-top-actions">
            <button type="button" class="mw-skip" id="mw-assembly-skip">Skip</button>
            <button type="button" class="mw-mute" id="mw-mute">Sound on</button>
            <button type="button" class="mw-exit" id="mw-exit">Exit</button>
          </div>
        </header>
        <div class="mw-assembly-copy">
          <h1>Put the motor together</h1>
          <p class="mw-hint">${ASSEMBLY_STAGE_HINT}</p>
        </div>
        <div class="mw-assembly-stage">
          <div class="mw-assembly-blueprint" id="mw-assembly-blueprint">
            ${assemblyBlueprintSvg()}
            <ol class="mw-flow" aria-hidden="true">
              ${ASSEMBLY_PARTS.map((part, index) => {
                const lit = flowLitThrough(assembly, part.id);
                const nodeLit = assembly.placed[part.id];
                return `<li class="mw-flow-step ${nodeLit ? "is-lit" : ""} ${lit ? "is-through" : ""}" data-flow="${part.id}">
                  <span class="mw-flow-node"></span>
                  ${index < ASSEMBLY_PARTS.length - 1 ? `<span class="mw-flow-line ${lit && assembly.placed[ASSEMBLY_PARTS[index + 1]!.id] ? "is-lit" : ""}"></span>` : ""}
                </li>`;
              }).join("")}
            </ol>
            ${ASSEMBLY_PARTS.map((part) => {
              const placed = assembly.placed[part.id];
              const matching = assembly.selected === part.id && !placed;
              const hinted = showHint && part.id === "turbopump" && !placed;
              const snapped = assembly.lastPlaced === part.id;
              const drop = assemblyDropLabel(part.id);
              return `<button type="button" class="mw-socket mw-socket-${part.id} ${placed ? "is-placed" : ""} ${matching || hinted ? "is-target" : ""} ${snapped ? "is-snapped" : ""}"
                data-socket="${part.id}"
                aria-label="${placed ? `${part.name} placed` : drop}"
                ${placed ? "disabled" : ""}>
                <span class="mw-socket-name">${part.name}</span>
                ${placed ? "" : `<span class="mw-socket-drop">${drop}</span>`}
              </button>`;
            }).join("")}
          </div>
        </div>
        <p class="mw-status" id="mw-assembly-status" aria-live="polite">${status}</p>
        ${
          complete
            ? `<p class="mw-assembly-summary" id="mw-assembly-summary">${ASSEMBLY_SUMMARY}</p>`
            : ""
        }
        <div class="mw-assembly-bin" aria-label="Parts bin">
          ${ASSEMBLY_PARTS.filter((part) => !assembly.placed[part.id])
            .map((part) => {
              const selected = assembly.selected === part.id;
              return `<button type="button" class="mw-assembly-part ${selected ? "is-selected" : ""}"
                data-assembly-part="${part.id}"
                aria-pressed="${selected}"
                aria-label="${part.name}. Drag onto the matching outline, or tap to select.">
                <span class="mw-assembly-grip" aria-hidden="true">⋮⋮</span>
                <span class="mw-assembly-part-name">${part.name}</span>
              </button>`;
            })
            .join("")}
        </div>
        ${
          complete
            ? `<button type="button" class="mw-primary" id="mw-assembly-done">${doneLabel}</button>`
            : ""
        }
        ${assemblyDragHintMarkup(showHint)}
      </div>
    `;
}

export function placeAssemblyDragHint(root: HTMLElement): void {
  const hint = root.querySelector<HTMLElement>("#mw-assembly-drag-hint");
  const blueprint = root.querySelector<HTMLElement>("#mw-assembly-blueprint");
  const socket = root.querySelector<HTMLElement>('[data-socket="turbopump"]');
  if (!hint || !blueprint || !socket) return;
  const from = blueprint.getBoundingClientRect();
  const to = socket.getBoundingClientRect();
  hint.style.setProperty("--hint-from-x", `${from.left + from.width / 2}px`);
  hint.style.setProperty("--hint-from-y", `${from.bottom - 28}px`);
  hint.style.setProperty("--hint-to-x", `${to.left + to.width / 2}px`);
  hint.style.setProperty("--hint-to-y", `${to.top + to.height / 2}px`);
  hint.classList.add("is-placed");
}

export function hideAssemblyDragHint(root: HTMLElement): void {
  root.querySelector("#mw-assembly-drag-hint")?.remove();
}

interface AssemblyDrag {
  partId: AssemblyPartId;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

let assemblyDrag: AssemblyDrag | null = null;
let assemblyGhost: HTMLElement | null = null;
let hintTimer: number | null = null;
const HINT_MS = 7800;

function clearHintTimer(): void {
  if (hintTimer == null) return;
  window.clearTimeout(hintTimer);
  hintTimer = null;
}

export function clearAssemblyDragGhost(): void {
  assemblyGhost?.remove();
  assemblyGhost = null;
  assemblyDrag = null;
  clearHintTimer();
}

function socketCenter(socket: HTMLElement): { x: number; y: number } {
  const box = socket.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function setHotSocket(root: HTMLElement, partId: AssemblyPartId | null, hot: boolean): void {
  root.querySelectorAll<HTMLElement>("[data-socket]").forEach((socket) => {
    const match = partId != null && socket.dataset.socket === partId;
    socket.classList.toggle("is-hot", hot && match && !socket.classList.contains("is-placed"));
  });
}

function markNearbySocket(
  root: HTMLElement,
  partId: AssemblyPartId,
  x: number,
  y: number,
): void {
  const socket = root.querySelector<HTMLElement>(`[data-socket="${partId}"]`);
  if (!socket || socket.classList.contains("is-placed")) {
    setHotSocket(root, partId, false);
    return;
  }
  const center = socketCenter(socket);
  const dx = x - center.x;
  const dy = y - center.y;
  const over = document.elementFromPoint(x, y)?.closest("[data-socket]") === socket;
  setHotSocket(root, partId, over || dx * dx + dy * dy <= NEARBY_PX * NEARBY_PX);
}

export interface BindAssemblyScreenOpts {
  root: HTMLElement;
  signal: AbortSignal;
  getAssembly: () => AssemblyState;
  getHintVisible: () => boolean;
  unlockAudio: () => void;
  onSkip: () => void;
  onDone: () => void;
  onExit: () => void;
  onHintDismiss: () => void;
  onHintExpire: () => void;
  onSelect: (partId: AssemblyPartId) => void;
  onPlace: (partId: string, socketId: string) => void;
  onDragCancel: () => void;
}

export function bindAssemblyScreen(opts: BindAssemblyScreenOpts): void {
  const { root, signal } = opts;
  clearHintTimer();

  const dismissHint = () => {
    if (!opts.getHintVisible() && !root.querySelector("#mw-assembly-drag-hint")) return;
    clearHintTimer();
    hideAssemblyDragHint(root);
    opts.onHintDismiss();
  };

  root.querySelector("#mw-exit")!.addEventListener("click", opts.onExit, { signal });
  root.querySelector("#mw-assembly-skip")!.addEventListener(
    "click",
    () => {
      opts.unlockAudio();
      opts.onSkip();
    },
    { signal },
  );
  root.querySelector("#mw-assembly-done")?.addEventListener(
    "click",
    () => {
      opts.unlockAudio();
      opts.onDone();
    },
    { signal },
  );

  const moveGhost = (x: number, y: number) => {
    if (!assemblyGhost) return;
    assemblyGhost.style.left = `${x}px`;
    assemblyGhost.style.top = `${y}px`;
  };

  const socketFromPoint = (x: number, y: number): string | null => {
    const hit = document.elementFromPoint(x, y);
    const socket = hit?.closest<HTMLElement>("[data-socket]");
    return socket?.dataset.socket ?? null;
  };

  root.querySelectorAll<HTMLButtonElement>("[data-assembly-part]").forEach((btn) => {
    const partId = btn.dataset.assemblyPart;
    btn.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType !== "mouse") return;
        if (!partId || !isAssemblyPartId(partId)) return;
        if (opts.getAssembly().placed[partId]) return;
        setHotSocket(root, partId, true);
      },
      { signal },
    );
    btn.addEventListener(
      "pointerleave",
      () => {
        if (assemblyDrag?.moved) return;
        if (!partId || !isAssemblyPartId(partId)) return;
        if (opts.getAssembly().selected === partId) return;
        setHotSocket(root, partId, false);
      },
      { signal },
    );
    btn.addEventListener(
      "pointerdown",
      (event) => {
        if (!partId || !isAssemblyPartId(partId) || opts.getAssembly().placed[partId]) return;
        dismissHint();
        opts.unlockAudio();
        event.preventDefault();
        btn.setPointerCapture(event.pointerId);
        btn.classList.add("is-held");
        assemblyDrag = {
          partId,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          moved: false,
        };
      },
      { signal },
    );
    btn.addEventListener(
      "pointermove",
      (event) => {
        if (!assemblyDrag || assemblyDrag.pointerId !== event.pointerId) return;
        const dx = event.clientX - assemblyDrag.startX;
        const dy = event.clientY - assemblyDrag.startY;
        if (!assemblyDrag.moved && dx * dx + dy * dy < DRAG_THRESHOLD_SQ) return;
        assemblyDrag.moved = true;
        btn.classList.add("is-dragging");
        if (!assemblyGhost) {
          assemblyGhost = document.createElement("div");
          assemblyGhost.className = "mw-assembly-ghost";
          assemblyGhost.innerHTML = `<span class="mw-assembly-grip" aria-hidden="true">⋮⋮</span><span>${assemblyPart(assemblyDrag.partId).name}</span>`;
          root.appendChild(assemblyGhost);
        }
        moveGhost(event.clientX, event.clientY);
        markNearbySocket(root, assemblyDrag.partId, event.clientX, event.clientY);
      },
      { signal },
    );
    const endDrag = (event: PointerEvent) => {
      if (!assemblyDrag || assemblyDrag.pointerId !== event.pointerId) return;
      const drag = assemblyDrag;
      const wasMoved = drag.moved;
      btn.classList.remove("is-held", "is-dragging");
      setHotSocket(root, drag.partId, false);
      clearAssemblyDragGhost();
      if (!wasMoved) {
        opts.unlockAudio();
        opts.onSelect(drag.partId);
        return;
      }
      const socketId = socketFromPoint(event.clientX, event.clientY);
      if (socketId) opts.onPlace(drag.partId, socketId);
      else opts.onDragCancel();
    };
    btn.addEventListener("pointerup", endDrag, { signal });
    btn.addEventListener("pointercancel", endDrag, { signal });
    btn.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
      },
      { signal },
    );
  });

  root.querySelectorAll<HTMLButtonElement>("[data-socket]").forEach((btn) => {
    btn.addEventListener(
      "pointerdown",
      () => {
        dismissHint();
      },
      { signal },
    );
    btn.addEventListener(
      "click",
      () => {
        const socketId = btn.dataset.socket;
        const selected = opts.getAssembly().selected;
        if (!socketId || !selected) return;
        opts.unlockAudio();
        opts.onPlace(selected, socketId);
      },
      { signal },
    );
  });

  if (opts.getHintVisible()) {
    requestAnimationFrame(() => placeAssemblyDragHint(root));
    hintTimer = window.setTimeout(() => {
      hintTimer = null;
      if (!opts.getHintVisible()) return;
      hideAssemblyDragHint(root);
      opts.onHintExpire();
    }, HINT_MS);
  }
}
