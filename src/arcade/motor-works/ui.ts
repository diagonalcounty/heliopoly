/**
 * Motor Works overlay (#391). Mounts a self-contained Arcade toy and
 * tears down every listener, timer, and node on exit.
 */
import "./motor-works.css";
import { isSoundOn, setSoundOn } from "../../audio/settings";
import {
  ERAS,
  PARTS,
  canDeletePart,
  canHotFire,
  canPlayCard,
  canRestorePart,
  createInitialState,
  deletePart,
  eraBenchmark,
  fiveStepGrade,
  formatQuarter,
  hotFire,
  playCard,
  restorePart,
  timelineDelta,
  victoryDelta,
  type ActionCardId,
  type PartId,
} from "./sim";

const ROOT_ID = "motor-works-root";
const HERO_SRC = "/arcade/motor-works/raptor-patent-hero.jpg";
const CUTAWAY_SRC = "/arcade/motor-works/motor-patent-cutaway.jpg";

const NODE_POS: Record<PartId, { x: number; y: number }> = {
  10: { x: 50, y: 33 },
  11: { x: 16, y: 27 },
  12: { x: 30, y: 16 },
  13: { x: 84, y: 42 },
  14: { x: 50, y: 48 },
  15: { x: 50, y: 76 },
  16: { x: 72, y: 21 },
  17: { x: 16, y: 50 },
  18: { x: 50, y: 8 },
};

const CARD_COPY: Record<
  ActionCardId,
  { family: string; title: string; blurb: string }
> = {
  resources: {
    family: "Resources & Crew",
    title: "Hire the crew",
    blurb: "Spend 10 Budget. More thrust. The motor pushes harder.",
  },
  factory: {
    family: "Factory Floor",
    title: "Clear a bottleneck",
    blurb: "Spend 8 Budget. A bottleneck is a slow spot. Flow goes up.",
  },
  question: {
    family: "5-Step Flow",
    title: "Question Requirement",
    blurb: "Ask if a part is truly needed. Reliability +4.",
  },
  simplify: {
    family: "5-Step Flow",
    title: "Simplify",
    blurb: "Make the path simpler so work moves faster.",
  },
  accelerate: {
    family: "5-Step Flow",
    title: "Accelerate",
    blurb: "Spend 6 Budget. Speed up the factory floor.",
  },
  automate: {
    family: "5-Step Flow",
    title: "Automate",
    blurb: "Spend 12 Budget. Delete a spare part first, or the waste locks in.",
  },
};

export interface MotorWorksHandle {
  close: () => void;
  isOpen: () => boolean;
}

interface MountOpts {
  onExit: () => void;
}

let active: MotorWorksHandle | null = null;

function reducedMotion(): boolean {
  return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function deltaLabel(delta: number): string {
  if (delta > 0) return `${delta}q ahead`;
  if (delta < 0) return `${Math.abs(delta)}q behind`;
  return "on pace";
}

function partById(id: PartId) {
  return PARTS.find((p) => p.id === id)!;
}

export function isMotorWorksOpen(): boolean {
  const root = document.getElementById(ROOT_ID);
  return !!root && !root.classList.contains("hidden");
}

export function closeMotorWorks(): void {
  active?.close();
}

export function openMotorWorks(opts: MountOpts): void {
  if (active) active.close();

  const abort = new AbortController();
  const { signal } = abort;
  let state = createInitialState();
  let screen: "start" | "play" | "victory" = "start";
  let paused = document.visibilityState === "hidden";
  let plumeTimer: number | null = null;
  let firing = false;
  let status =
    "You have 2 action points this quarter. Build the motor, then Hot-Fire.";

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.className = "handbook motor-works-overlay";
  root.setAttribute("aria-hidden", "false");
  document.body.appendChild(root);
  document.body.classList.add("handbook-open");

  const clearPlumeTimer = () => {
    if (plumeTimer != null) {
      window.clearTimeout(plumeTimer);
      plumeTimer = null;
    }
  };

  const close = () => {
    if (!active) return;
    abort.abort();
    clearPlumeTimer();
    root.remove();
    active = null;
    opts.onExit();
  };

  active = { close, isOpen: () => document.body.contains(root) };

  const paintMute = (btn: HTMLButtonElement) => {
    const on = isSoundOn();
    btn.setAttribute("aria-pressed", String(!on));
    btn.setAttribute("aria-label", on ? "Mute sound" : "Unmute sound");
    btn.textContent = on ? "Sound on" : "Muted";
  };

  const render = () => {
    root.classList.toggle("is-paused", paused);
    root.classList.toggle("is-reduced-motion", reducedMotion());
    root.classList.toggle("is-firing", firing && !paused && !reducedMotion());
    if (screen === "start") renderStart();
    else if (screen === "victory") renderVictory();
    else renderPlay();
  };

  const renderStart = () => {
    root.innerHTML = `
      <div class="mw-shell mw-start">
        <header class="mw-top">
          <p class="mw-kicker">Arcade · Motor Works</p>
          <div class="mw-top-actions">
            <button type="button" class="mw-mute" id="mw-mute">Sound on</button>
            <button type="button" class="mw-exit" id="mw-exit">Exit</button>
          </div>
        </header>
        <div class="mw-hero-stage">
          <div class="mw-hero-frame">
            <img class="mw-hero-img" src="${HERO_SRC}" alt="Colorized patent drawing of a Raptor 3 motor firing straight down" />
            <p class="mw-fig-badge">FIG. 5 · RAPTOR 3</p>
            <div class="mw-callouts" aria-hidden="false">
              <p class="mw-callout"><span>A</span> Chamber — where the fire starts</p>
              <p class="mw-callout"><span>B</span> Nozzle — the bell that aims the blast</p>
              <p class="mw-callout"><span>C</span> Plume — hot-fire shooting straight down</p>
            </div>
          </div>
        </div>
        <div class="mw-start-copy">
          <h1>Feel the Power</h1>
          <p class="mw-headline">SpaceX took 24 years to build this. Beat their timeline.</p>
          <p class="mw-telemetry">250 tf thrust · 1,525 kg · Shieldless · First flown 2026</p>
          <button type="button" class="mw-primary" id="mw-start">Start Building</button>
        </div>
      </div>
    `;
    const mute = root.querySelector<HTMLButtonElement>("#mw-mute")!;
    paintMute(mute);
    mute.addEventListener(
      "click",
      () => {
        setSoundOn(!isSoundOn());
        paintMute(mute);
      },
      { signal },
    );
    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelector("#mw-start")!.addEventListener(
      "click",
      () => {
        screen = "play";
        state = createInitialState();
        status =
          "Tap a card or a spare part. Hot-Fire ends the quarter.";
        render();
      },
      { signal },
    );
  };

  const renderPlay = () => {
    const era = eraBenchmark(state.era);
    const delta = timelineDelta(state);
    const ctaRestore = state.rud;
    root.innerHTML = `
      <div class="mw-shell mw-play">
        <header class="mw-top mw-play-top">
          <div class="mw-stat"><span>Budget</span><strong>${state.budget}</strong></div>
          <div class="mw-stat"><span>Date</span><strong>${formatQuarter(state.quarterIndex)}</strong></div>
          <div class="mw-stat"><span>Era</span><strong>${state.era} · ${era.motor}</strong></div>
          <div class="mw-stat"><span>SpaceX</span><strong>${deltaLabel(delta)}</strong></div>
          <button type="button" class="mw-exit" id="mw-exit">Exit</button>
        </header>
        <ol class="mw-timeline" aria-label="SpaceX motor timeline">
          ${ERAS.map((e) => {
            const done = (state.qualificationQuarters[e.era] ?? null) != null;
            const current = e.era === state.era;
            return `<li class="${done ? "is-done" : ""} ${current ? "is-current" : ""}">
              <span>${e.motor}</span>
              <small>${e.spacexDate}</small>
            </li>`;
          }).join("")}
        </ol>
        <div class="mw-gauges" aria-label="Motor gauges">
          <div><span>Thrust</span><b>${state.thrust}</b><i>need ${era.thrustMin}</i></div>
          <div><span>Flow</span><b>${state.flow}</b><i>need ${era.flowMin}</i></div>
          <div><span>Reliability</span><b>${state.reliability}</b><i>need ${era.reliabilityMin}</i></div>
          <div><span>Build</span><b>${state.progress}%</b><i>${state.ap} AP left</i></div>
        </div>
        <div class="mw-stand">
          <div class="mw-cutaway">
            <img src="${CUTAWAY_SRC}" alt="Patent cutaway of a liquid rocket motor on the test stand" />
            <p class="mw-fig-badge">${era.figLabel}</p>
            ${PARTS.map((part) => {
              const pos = NODE_POS[part.id];
              const deleted = state.deletedParts.includes(part.id);
              const kind = part.optional ? "optional spare" : "required";
              return `<button type="button" class="mw-node ${part.optional ? "is-optional" : "is-required"} ${deleted ? "is-deleted" : ""}"
                data-part="${part.id}"
                style="left:${pos.x}%;top:${pos.y}%"
                aria-label="${part.id} ${part.name}, ${kind}${deleted ? ", deleted" : ""}"
                ${deleted || !canDeletePart(state, part.id) ? "disabled" : ""}>
                <span class="mw-node-num">${part.id}</span>
                ${deleted ? `<span class="mw-del">DEL</span>` : ""}
              </button>`;
            }).join("")}
            <div class="mw-plume" aria-hidden="true"></div>
          </div>
          <p class="mw-hint">Tap a numbered part. Spare parts like the sensor bracket can go. The turbopump and injector must stay — they feed and spray the fuel.</p>
        </div>
        <p class="mw-status" id="mw-status" aria-live="polite">${status}</p>
        <div class="mw-cards">
          ${(Object.keys(CARD_COPY) as ActionCardId[])
            .map((id) => {
              const copy = CARD_COPY[id];
              const enabled = canPlayCard(state, id) && !state.rud;
              return `<button type="button" class="mw-card" data-card="${id}" ${enabled ? "" : "disabled"}>
                <small>${copy.family}</small>
                <strong>${copy.title}</strong>
                <span>${copy.blurb}</span>
              </button>`;
            })
            .join("")}
        </div>
        <button type="button" class="mw-primary mw-cta" id="mw-cta" ${
          ctaRestore ? (canRestorePart(state) ? "" : "disabled") : canHotFire(state) ? "" : "disabled"
        }>
          ${ctaRestore ? "Restore Part" : "Hot-Fire"}
        </button>
      </div>
    `;

    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelectorAll<HTMLButtonElement>("[data-card]").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const card = btn.dataset.card as ActionCardId;
          const next = playCard(state, card);
          if (next === state) {
            status = "That card needs more Budget or an action point.";
          } else {
            const wasted =
              next.fiveStep.lockedInWaste > state.fiveStep.lockedInWaste;
            state = next;
            if (card === "automate" && wasted) {
              status = "Locked-In Waste: you automated a spare part that was still there.";
            } else if (card === "factory") {
              status = "Bottleneck cleared. Flow is how fast the factory can work.";
            } else {
              status = `${CARD_COPY[card].title} done. ${state.ap} AP left.`;
            }
          }
          render();
        },
        { signal },
      );
    });
    root.querySelectorAll<HTMLButtonElement>("[data-part]").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const id = Number(btn.dataset.part) as PartId;
          const part = partById(id);
          const next = deletePart(state, id);
          if (next === state) {
            status = "You can delete up to 3 parts this era, and you need an action point.";
          } else if (!part.optional) {
            state = next;
            status = `RUD! The ${part.name} is required. Restore Part before you Hot-Fire.`;
          } else {
            state = next;
            status = `Deleted the ${part.name}. Later builds this era go faster.`;
          }
          render();
        },
        { signal },
      );
    });
    root.querySelector("#mw-cta")!.addEventListener(
      "click",
      () => {
        if (state.rud) {
          const next = restorePart(state);
          if (next !== state) {
            state = next;
            status = "Part restored. Reliability is back up. You can Hot-Fire again.";
          }
          render();
          return;
        }
        if (!canHotFire(state) || firing) return;
        const beforeEra = state.era;
        const beforeRud = state.rud;
        const next = hotFire(state);
        if (next === state) return;
        const didRud = next.rud && !beforeRud;
        const qualified = next.era !== beforeEra || next.phase === "victory";
        firing = !didRud;
        state = next;
        if (didRud) {
          status = "RUD — Rapid Unscheduled Disassembly. The motor broke on the stand. Restore Part.";
        } else if (next.phase === "victory") {
          screen = "victory";
          firing = false;
          render();
          return;
        } else if (qualified) {
          status = `${eraBenchmark(beforeEra).motor} qualified. Next motor: ${eraBenchmark(next.era).motor}.`;
        } else {
          status = `Hot-Fire done. ${formatQuarter(state.quarterIndex)}. 2 AP ready.`;
        }
        render();
        if (firing) {
          clearPlumeTimer();
          plumeTimer = window.setTimeout(() => {
            firing = false;
            plumeTimer = null;
            if (document.body.contains(root)) render();
          }, reducedMotion() || paused ? 0 : 700);
        }
      },
      { signal },
    );
  };

  const renderVictory = () => {
    const q = state.qualificationQuarters[5] ?? state.quarterIndex;
    const delta = victoryDelta(state) ?? 97 - q;
    root.innerHTML = `
      <div class="mw-shell mw-victory">
        <header class="mw-top">
          <p class="mw-kicker">Raptor 3 qualified</p>
          <button type="button" class="mw-exit" id="mw-exit">Exit</button>
        </header>
        <div class="mw-victory-card">
          <p class="mw-fig-badge">FIG. 5 · RAPTOR 3</p>
          <h1>You beat the stand</h1>
          <p>Final date <strong>${formatQuarter(q)}</strong></p>
          <p>SpaceX timeline <strong>${deltaLabel(delta)}</strong></p>
          <p>Motors built <strong>${state.motorsBuilt}</strong></p>
          <p>5-Step Flow grade <strong>${fiveStepGrade(state)}</strong></p>
          <p class="mw-hint">Question, delete spare parts, simplify, accelerate, then automate. That is the 5-step flow.</p>
          <button type="button" class="mw-primary" id="mw-done">Back to Arcade</button>
        </div>
      </div>
    `;
    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelector("#mw-done")!.addEventListener("click", close, { signal });
  };

  document.addEventListener(
    "visibilitychange",
    () => {
      paused = document.visibilityState === "hidden";
      if (paused) {
        firing = false;
        clearPlumeTimer();
      }
      if (document.body.contains(root)) render();
    },
    { signal },
  );

  try {
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
      "change",
      () => {
        if (document.body.contains(root)) render();
      },
      { signal },
    );
  } catch {
    /* no matchMedia */
  }

  render();
  root.querySelector<HTMLButtonElement>("#mw-start")?.focus();
}
