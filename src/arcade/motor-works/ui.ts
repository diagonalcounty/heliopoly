/**
 * Motor Works overlay (#391 / #392 / #393). Mounts a self-contained Arcade toy
 * and tears down every listener, timer, audio node, and DOM node on exit.
 */
import "./motor-works.css";
import { isSoundOn, setSoundOn } from "../../audio/settings";
import {
  installMotorAudioUnlock,
  motorHaptic,
  pauseMotorAudio,
  playMotorCue,
  resumeMotorAudio,
  teardownMotorAudio,
  unlockMotorAudio,
} from "./cues";
import { factoryStations } from "./factory";
import {
  GAUGE_POP_MS,
  engineGateLabel,
  gaugeDeltas,
  hasGaugeDelta,
  movesLeftLabel,
  movesReadyLabel,
  nextEngineGoal,
  signedDeltaLabel,
  type GaugeDeltas,
} from "./feedback";
import {
  RESTORE_BANNER_COPY,
  RUD_BOOM_MS,
  canInspectRemove,
  partInspectCopy,
  removeBlockedReason,
  restoreSpotlightOn,
} from "./inspect";
import {
  coachSentence,
  dismissOnboardingSession,
  noteFirstHotFire,
  onboardingStep,
} from "./onboarding";
import { ERA_PLATE_FALLBACK, ERA_PLATE_SRCS, eraPlateSrc } from "./plates";
import {
  canChooseEventOption,
  decisionEvent,
  eventCostsWaived,
} from "./events";
import {
  DEFAULT_UI_SPEED,
  ERA5_BENCHMARK_QUARTER,
  ERAS,
  PARTS,
  SPEEDS,
  canHotFire,
  canPlayCard,
  canResolveEvent,
  canRestorePart,
  createInitialState,
  deletePart,
  eraBenchmark,
  fiveStepGrade,
  formatQuarter,
  hotFire,
  playCard,
  resolveEvent,
  restorePart,
  speedParams,
  timelineDelta,
  victoryDelta,
  type ActionCardId,
  type EraId,
  type EventOptionId,
  type GameSpeed,
  type PartId,
} from "./sim";
import { readSpeedBest, writeFinishedRun } from "./storage";

const ROOT_ID = "motor-works-root";
const HERO_SRC = "/arcade/motor-works/raptor-patent-hero.jpg";

const NODE_POS: Record<PartId, { x: number; y: number }> = {
  10: { x: 50, y: 34 },
  11: { x: 14, y: 34 },
  12: { x: 32, y: 20 },
  13: { x: 86, y: 44 },
  14: { x: 50, y: 54 },
  15: { x: 50, y: 78 },
  16: { x: 68, y: 20 },
  17: { x: 14, y: 54 },
  18: { x: 50, y: 6 },
};

/** Raptor 3 is shieldless and narrower; pull side nodes onto the body. */
const NODE_POS_ERA5: Record<PartId, { x: number; y: number }> = {
  10: { x: 50, y: 34 },
  11: { x: 24, y: 34 },
  12: { x: 27, y: 15 },
  13: { x: 76, y: 46 },
  14: { x: 50, y: 54 },
  15: { x: 50, y: 78 },
  16: { x: 73, y: 15 },
  17: { x: 24, y: 54 },
  18: { x: 50, y: 6 },
};

const CARD_COPY: Record<
  ActionCardId,
  { family: string; title: string; blurb: string }
> = {
  resources: {
    family: "Resources & Crew",
    title: "Hire crew",
    blurb: "Spend 10 Budget. Thrust goes up.",
  },
  factory: {
    family: "Factory Floor",
    title: "Clear bottleneck",
    blurb: "Spend 8 Budget. Flow goes up.",
  },
  question: {
    family: "5-Step Flow",
    title: "Ask if needed",
    blurb: "Ask if a part is truly needed. Reliability +4.",
  },
  simplify: {
    family: "5-Step Flow",
    title: "Simplify",
    blurb: "Make the path simpler. Flow goes up.",
  },
  accelerate: {
    family: "5-Step Flow",
    title: "Speed up",
    blurb: "Spend 6 Budget. The factory works faster.",
  },
  automate: {
    family: "5-Step Flow",
    title: "Automate",
    blurb: "Spend 12 Budget. Remove a spare part first.",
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
const plateCache = new Map<string, HTMLImageElement>();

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

function nodePos(era: EraId, id: PartId): { x: number; y: number } {
  return era === 5 ? NODE_POS_ERA5[id] : NODE_POS[id];
}

function preloadPlates(): void {
  for (const src of ERA_PLATE_SRCS) {
    if (plateCache.has(src)) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    plateCache.set(src, img);
  }
}

function plateReady(src: string): boolean {
  const cached = plateCache.get(src);
  return !!cached && cached.complete && cached.naturalWidth > 0;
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
  let speed: GameSpeed = DEFAULT_UI_SPEED;
  let state = createInitialState(speed);
  let screen: "start" | "play" | "victory" = "start";
  let paused = document.visibilityState === "hidden";
  let plumeTimer: number | null = null;
  let firing = false;
  let shownPlate = eraPlateSrc(1);
  let playedCardThisTurn = false;
  let deletedPartThisTurn = false;
  let pendingGaugePops: GaugeDeltas | null = null;
  let gaugePopTimer: number | null = null;
  let inspectedPart: PartId | null = null;
  let popoverReason: string | null = null;
  let rudBoom = false;
  let rudBoomTimer: number | null = null;
  const startQuarterStatus = (forSpeed: GameSpeed) => {
    const n = speedParams(forSpeed).apPerQuarter;
    const moves = n === 1 ? "1 Move" : `${n} Moves`;
    return `You have ${moves} this quarter. Build the motor, then Hot-Fire.`;
  };
  let status = startQuarterStatus(speed);

  preloadPlates();

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.className = "handbook motor-works-overlay";
  root.setAttribute("aria-hidden", "false");
  document.body.appendChild(root);
  document.body.classList.add("handbook-open");
  installMotorAudioUnlock(root);

  const clearPlumeTimer = () => {
    if (plumeTimer != null) {
      window.clearTimeout(plumeTimer);
      plumeTimer = null;
    }
  };

  const clearGaugePopTimer = () => {
    if (gaugePopTimer != null) {
      window.clearTimeout(gaugePopTimer);
      gaugePopTimer = null;
    }
  };

  const clearGaugePops = () => {
    clearGaugePopTimer();
    pendingGaugePops = null;
    root.querySelectorAll(".mw-delta-pop").forEach((node) => node.remove());
  };

  const clearRudBoomTimer = () => {
    if (rudBoomTimer != null) {
      window.clearTimeout(rudBoomTimer);
      rudBoomTimer = null;
    }
  };

  const stopRudBoom = () => {
    clearRudBoomTimer();
    rudBoom = false;
  };

  const startRudBoom = () => {
    stopRudBoom();
    if (reducedMotion() || paused) {
      rudBoom = false;
      return;
    }
    rudBoom = true;
    rudBoomTimer = window.setTimeout(() => {
      rudBoomTimer = null;
      rudBoom = false;
      if (document.body.contains(root)) render();
    }, RUD_BOOM_MS);
  };

  const closePopover = () => {
    inspectedPart = null;
    popoverReason = null;
  };

  const queueGaugePops = (before: typeof state, after: typeof state) => {
    const deltas = gaugeDeltas(before, after);
    if (!hasGaugeDelta(deltas)) {
      clearGaugePops();
      return;
    }
    pendingGaugePops = deltas;
    clearGaugePopTimer();
    gaugePopTimer = window.setTimeout(() => {
      gaugePopTimer = null;
      pendingGaugePops = null;
      if (document.body.contains(root)) {
        root.querySelectorAll(".mw-delta-pop").forEach((node) => node.remove());
      }
    }, GAUGE_POP_MS);
  };

  const paintGaugePops = () => {
    root.querySelectorAll(".mw-delta-pop").forEach((node) => node.remove());
    if (!pendingGaugePops) return;
    const pops: Array<{ selector: string; delta: number; label: string }> = [
      { selector: '[data-gauge="thrust"]', delta: pendingGaugePops.thrust, label: "Thrust" },
      { selector: '[data-gauge="flow"]', delta: pendingGaugePops.flow, label: "Flow" },
      {
        selector: '[data-gauge="reliability"]',
        delta: pendingGaugePops.reliability,
        label: "Reliability",
      },
      { selector: '[data-gauge="build"]', delta: pendingGaugePops.build, label: "Build" },
      { selector: '[data-stat="budget"]', delta: pendingGaugePops.budget, label: "Budget" },
    ];
    for (const pop of pops) {
      if (pop.delta === 0) continue;
      const host = root.querySelector(pop.selector);
      if (!host) continue;
      const el = document.createElement("span");
      el.className = pop.delta < 0 ? "mw-delta-pop is-neg" : "mw-delta-pop";
      el.textContent = pop.delta > 0 ? `+${pop.delta}` : `−${Math.abs(pop.delta)}`;
      el.setAttribute("aria-label", signedDeltaLabel(pop.delta, pop.label));
      host.appendChild(el);
    }
  };

  const close = () => {
    if (!active) return;
    abort.abort();
    clearPlumeTimer();
    clearGaugePops();
    stopRudBoom();
    closePopover();
    teardownMotorAudio();
    dismissOnboardingSession();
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

  const bindMute = () => {
    const mute = root.querySelector<HTMLButtonElement>("#mw-mute");
    if (!mute) return;
    paintMute(mute);
    mute.addEventListener(
      "click",
      () => {
        unlockMotorAudio();
        setSoundOn(!isSoundOn());
        paintMute(mute);
      },
      { signal },
    );
  };

  const coach = () =>
    onboardingStep({
      quarterIndex: state.quarterIndex,
      playedCard: playedCardThisTurn,
      deletedPart: deletedPartThisTurn,
      canStillDelete: state.ap > 0 && !state.rud,
    });

  const render = () => {
    root.classList.toggle("is-paused", paused);
    root.classList.toggle("is-reduced-motion", reducedMotion());
    root.classList.toggle("is-firing", firing && !paused && !reducedMotion());
    root.classList.toggle("is-rud", restoreSpotlightOn(state) && screen === "play");
    root.classList.toggle(
      "is-rud-boom",
      rudBoom && !paused && !reducedMotion() && screen === "play",
    );
    root.classList.toggle(
      "is-rud-stamp",
      restoreSpotlightOn(state) && reducedMotion() && screen === "play",
    );
    if (screen === "start") renderStart();
    else if (screen === "victory") renderVictory();
    else renderPlay();
  };

  const beginRun = () => {
    unlockMotorAudio();
    screen = "play";
    state = createInitialState(speed);
    shownPlate = eraPlateSrc(1);
    playedCardThisTurn = false;
    deletedPartThisTurn = false;
    firing = false;
    clearGaugePops();
    stopRudBoom();
    closePopover();
    status = "Tap a card or a spare part. Hot-Fire ends the quarter.";
    render();
  };

  const personalBestLine = (forSpeed: GameSpeed): string => {
    const best = readSpeedBest(forSpeed);
    if (!best) {
      return `No personal best on ${SPEEDS[forSpeed].label} yet. Finish Raptor 3 to set one.`;
    }
    return `Personal best on ${SPEEDS[forSpeed].label}: ${formatQuarter(best.bestQuarterIndex)} · ${deltaLabel(best.bestDeltaQuarters)} versus SpaceX.`;
  };

  const speedHint = (forSpeed: GameSpeed): string => {
    if (forSpeed === "quick") {
      return "Quick: 3 Moves each quarter, cheaper builds, and a safer Reliability line.";
    }
    if (forSpeed === "marathon") {
      return "Marathon: 2 Moves each quarter, slower builds, tighter Budget, and one extra factory choice in each era.";
    }
    return "Standard: the original pace. 2 Moves each quarter.";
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
          <p class="mw-speed-label" id="mw-speed-label">Game speed — one turn is still one quarter</p>
          <div class="mw-speed" role="group" aria-labelledby="mw-speed-label">
            ${(["quick", "standard", "marathon"] as GameSpeed[])
              .map((id) => {
                const selected = id === speed;
                return `<button type="button" class="mw-speed-btn ${selected ? "is-selected" : ""}" data-speed="${id}" aria-pressed="${selected}">${SPEEDS[id].label}</button>`;
              })
              .join("")}
          </div>
          <p class="mw-hint" id="mw-speed-hint">${speedHint(speed)}</p>
          <p class="mw-best" id="mw-best">${personalBestLine(speed)}</p>
          <button type="button" class="mw-primary" id="mw-start">Start Building</button>
        </div>
      </div>
    `;
    bindMute();
    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const next = btn.dataset.speed;
          if (next === "quick" || next === "standard" || next === "marathon") {
            speed = next;
            render();
          }
        },
        { signal },
      );
    });
    root.querySelector("#mw-start")!.addEventListener("click", beginRun, { signal });
  };

  const bindPlate = (img: HTMLImageElement, era: EraId) => {
    const wanted = eraPlateSrc(era);
    const apply = (src: string) => {
      if (img.getAttribute("src") !== src) img.src = src;
      shownPlate = src;
    };
    img.addEventListener(
      "error",
      () => {
        if (img.getAttribute("src") !== ERA_PLATE_FALLBACK) apply(ERA_PLATE_FALLBACK);
      },
      { signal },
    );
    if (wanted === shownPlate || plateReady(wanted)) {
      apply(wanted);
      return;
    }
    apply(shownPlate);
    const cached = plateCache.get(wanted) ?? new Image();
    const swap = () => {
      if (!document.body.contains(img)) return;
      apply(wanted);
    };
    if (cached.complete && cached.naturalWidth > 0) swap();
    else {
      cached.addEventListener("load", swap, { once: true, signal });
      cached.addEventListener(
        "error",
        () => apply(ERA_PLATE_FALLBACK),
        { once: true, signal },
      );
      if (!plateCache.has(wanted)) {
        cached.src = wanted;
        plateCache.set(wanted, cached);
      }
    }
  };

  const renderPlay = () => {
    const era = eraBenchmark(state.era);
    const delta = timelineDelta(state);
    const ctaRestore = state.rud;
    const step = coach();
    const stations = factoryStations(state);
    const plateSrc = plateReady(eraPlateSrc(state.era))
      ? eraPlateSrc(state.era)
      : shownPlate;
    const goal = nextEngineGoal(state);
    root.innerHTML = `
      <div class="mw-shell mw-play">
        <header class="mw-top mw-play-top">
          <div class="mw-stat" data-stat="budget"><span>Budget</span><strong>${state.budget}</strong></div>
          <div class="mw-stat"><span>Date</span><strong>${formatQuarter(state.quarterIndex)}</strong></div>
          <div class="mw-stat"><span>Era</span><strong>${state.era} · ${era.motor}</strong></div>
          <div class="mw-stat"><span>SpaceX</span><strong>${deltaLabel(delta)}</strong></div>
          <div class="mw-top-actions">
            <button type="button" class="mw-mute" id="mw-mute">Sound on</button>
            <button type="button" class="mw-exit" id="mw-exit">Exit</button>
          </div>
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
          <div data-gauge="thrust"><span>Thrust</span><b>${state.thrust}</b><i>need ${era.thrustMin}</i></div>
          <div data-gauge="flow"><span>Flow</span><b>${state.flow}</b><i>need ${era.flowMin}</i></div>
          <div data-gauge="reliability"><span>Reliability</span><b>${state.reliability}</b><i>need ${era.reliabilityMin}</i></div>
          <div data-gauge="build"><span>Build</span><b>${state.progress}%</b><i>${movesLeftLabel(state.ap)}</i></div>
        </div>
        <section class="mw-next-goal" id="mw-next-goal" aria-label="Next Engine Goal">
          <p class="mw-next-goal-label">Next Engine Goal</p>
          <p class="mw-next-goal-motor">Next engine: ${goal.motor}</p>
          <p class="mw-next-goal-build">Build ${goal.progress}%</p>
          <ul class="mw-next-goal-gates">
            <li>${engineGateLabel("Thrust", goal.thrust)}</li>
            <li>${engineGateLabel("Flow", goal.flow)}</li>
            <li>${engineGateLabel("Reliability", goal.reliability)}</li>
          </ul>
        </section>
        <div class="mw-factory" aria-label="Factory floor: Foundry to 3D Printers to Assembly to Test Stand">
          ${stations
            .map(
              (st) => `<div class="mw-station ${st.bottleneck ? "is-bottleneck" : ""}" data-station="${st.id}">
                <span>${st.name}</span>
                <b>${st.throughput}</b>
                ${st.bottleneck ? `<em>BOTTLENECK</em>` : ""}
              </div>`,
            )
            .join("")}
        </div>
        <div class="mw-stand">
          <p class="mw-fig-badge mw-fig-stand">${era.figLabel}</p>
          <div class="mw-cutaway">
            <div class="mw-plate">
              <img class="mw-plate-img" src="${plateSrc}" width="864" height="1152" alt="Patent cutaway of the ${era.motor} motor on the test stand" />
              ${PARTS.map((part) => {
                const pos = nodePos(state.era, part.id);
                const deleted = state.deletedParts.includes(part.id);
                const kind = part.optional ? "optional spare" : "required";
                const coachDelete = step === "delete" && part.optional && !deleted;
                const inspected = inspectedPart === part.id;
                return `<button type="button" class="mw-node ${part.optional ? "is-optional" : "is-required"} ${deleted ? "is-deleted" : ""} ${coachDelete ? "is-coach" : ""} ${inspected ? "is-inspected" : ""}"
                  data-part="${part.id}"
                  style="left:${pos.x}%;top:${pos.y}%"
                  aria-label="${part.id} ${part.name}, ${kind}${deleted ? ", deleted" : ""}"
                  aria-expanded="${inspected ? "true" : "false"}"
                  aria-controls="mw-part-popover">
                  <span class="mw-node-num">${part.id}</span>
                  ${deleted ? `<span class="mw-del">DEL</span>` : ""}
                </button>`;
              }).join("")}
              <div class="mw-plume" aria-hidden="true"></div>
              ${rudFxHtml()}
            </div>
            ${
              restoreSpotlightOn(state) && reducedMotion()
                ? `<p class="mw-rud-stamp" id="mw-rud-stamp">RUD</p>`
                : ""
            }
          </div>
          <p class="mw-hint">Tap a numbered part to look at it. Spare parts like the sensor bracket can go. The turbopump and injector must stay — they feed and spray the fuel.</p>
        </div>
        ${
          step
            ? `<p class="mw-coach" id="mw-coach" aria-live="polite">${coachSentence(step)}</p>`
            : ""
        }
        <p class="mw-status" id="mw-status" aria-live="polite">${status}</p>
        <div class="mw-cards ${step === "card" ? "is-coach" : ""}">
          ${(Object.keys(CARD_COPY) as ActionCardId[])
            .map((id) => {
              const copy = CARD_COPY[id];
              const enabled = canPlayCard(state, id) && !state.rud;
              return `<button type="button" class="mw-card ${step === "card" && enabled ? "is-coach" : ""}" data-card="${id}" ${enabled ? "" : "disabled"}>
                <small>${copy.family}</small>
                <strong>${copy.title}</strong>
                <span>${copy.blurb}</span>
              </button>`;
            })
            .join("")}
        </div>
        <div class="mw-action-dock">
          ${
            restoreSpotlightOn(state)
              ? `<p class="mw-restore-banner" id="mw-restore-banner">${RESTORE_BANNER_COPY}</p>`
              : ""
          }
          <button type="button" class="mw-primary mw-cta ${step === "hotfire" ? "is-coach" : ""} ${
            ctaRestore ? "is-restore" : ""
          }" id="mw-cta" ${
            ctaRestore ? (canRestorePart(state) ? "" : "disabled") : canHotFire(state) ? "" : "disabled"
          }>
            ${ctaRestore ? "Restore Part" : "Hot-Fire"}
          </button>
        </div>
        ${partPopoverHtml()}
        ${eventCardHtml()}
      </div>
    `;

    bindMute();
    const plateImg = root.querySelector<HTMLImageElement>(".mw-plate-img");
    if (plateImg) bindPlate(plateImg, state.era);
    bindEventCard();
    paintGaugePops();

    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelectorAll<HTMLButtonElement>("[data-card]").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          unlockMotorAudio();
          const card = btn.dataset.card as ActionCardId;
          const before = state;
          const next = playCard(state, card);
          if (next === state) {
            status = "That card needs more Budget or a Move.";
          } else {
            const wasted =
              next.fiveStep.lockedInWaste > state.fiveStep.lockedInWaste;
            queueGaugePops(before, next);
            state = next;
            playedCardThisTurn = true;
            if (card === "automate" && wasted) {
              status = "Locked-In Waste: you automated a spare part that was still there.";
            } else if (card === "factory") {
              status = "Bottleneck cleared. Flow is how fast the factory can work.";
            } else {
              status = `${CARD_COPY[card].title} done. ${movesLeftLabel(state.ap)}`;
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
        (ev) => {
          ev.stopPropagation();
          unlockMotorAudio();
          const id = Number(btn.dataset.part) as PartId;
          inspectedPart = id;
          popoverReason = removeBlockedReason(state, id);
          render();
        },
        { signal },
      );
    });
    bindPartPopover();
    root.querySelector("#mw-cta")!.addEventListener(
      "click",
      () => {
        unlockMotorAudio();
        if (state.rud) {
          const before = state;
          const next = restorePart(state);
          if (next !== state) {
            queueGaugePops(before, next);
            state = next;
            stopRudBoom();
            closePopover();
            status = "Part restored. Reliability is back up. You can Hot-Fire again.";
          }
          render();
          return;
        }
        if (!canHotFire(state) || firing) return;
        const before = state;
        const beforeEra = state.era;
        const beforeRud = state.rud;
        const next = hotFire(state);
        if (next === state) return;
        const didRud = next.rud && !beforeRud;
        const qualified = next.era !== beforeEra || next.phase === "victory";
        firing = !didRud;
        queueGaugePops(before, next);
        state = next;
        noteFirstHotFire();
        playedCardThisTurn = false;
        deletedPartThisTurn = false;
        if (didRud) {
          playMotorCue("rud");
          startRudBoom();
          closePopover();
          status = "RUD — Rapid Unscheduled Disassembly. The motor broke on the stand. Restore Part.";
        } else {
          playMotorCue("hotFire");
          motorHaptic("hotFire");
          if (qualified) {
            playMotorCue("qualify");
            motorHaptic("qualify");
          }
          if (next.phase === "victory") {
            screen = "victory";
            firing = false;
            render();
            return;
          }
          if (qualified) {
            shownPlate = eraPlateSrc(beforeEra);
            status = `${eraBenchmark(beforeEra).motor} qualified. Next motor: ${eraBenchmark(next.era).motor}.`;
          } else {
            status = `Hot-Fire done. ${formatQuarter(state.quarterIndex)}. ${movesReadyLabel(state.ap)}`;
          }
        }
        if (state.pendingEvent) {
          const pending = decisionEvent(state.pendingEvent.kind, state.pendingEvent.era);
          if (pending) status = `${pending.title}. Pick one choice to keep building.`;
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

  const rudFxHtml = () => {
    if (!rudBoom || reducedMotion() || paused) return "";
    return `<div class="mw-rud-fx" id="mw-rud-fx" aria-hidden="true">
      <div class="mw-rud-flash"></div>
      <div class="mw-rud-shock"></div>
      <svg class="mw-rud-sparks" viewBox="0 0 100 100" preserveAspectRatio="none">
        <g fill="none" stroke="#ffe7a8" stroke-width="0.7">
          <path d="M50 48 L38 22"/>
          <path d="M50 48 L64 18"/>
          <path d="M50 48 L78 36"/>
          <path d="M50 48 L82 58"/>
          <path d="M50 48 L70 78"/>
          <path d="M50 48 L28 74"/>
          <path d="M50 48 L18 52"/>
          <path d="M50 48 L22 30"/>
        </g>
        <g fill="#6ec8ff">
          <circle cx="36" cy="28" r="1.1"/>
          <circle cx="68" cy="24" r="0.9"/>
          <circle cx="76" cy="50" r="1.2"/>
          <circle cx="62" cy="72" r="1"/>
          <circle cx="30" cy="66" r="0.8"/>
          <circle cx="24" cy="40" r="1"/>
        </g>
      </svg>
    </div>`;
  };

  const partPopoverHtml = () => {
    if (inspectedPart == null) return "";
    const copy = partInspectCopy(inspectedPart);
    if (!copy) return "";
    const blocked = !canInspectRemove(state, inspectedPart);
    const reason = popoverReason ?? removeBlockedReason(state, inspectedPart);
    return `<div class="mw-part-popover" id="mw-part-popover" role="dialog" aria-modal="true" aria-labelledby="mw-part-popover-title">
      <div class="mw-part-popover-card">
        <p class="mw-part-kicker" id="mw-part-popover-title">${copy.title}</p>
        <p class="mw-part-badge ${copy.badge === "SPARE" ? "is-spare" : "is-required"}">${copy.badge}</p>
        <p class="mw-part-role">${copy.role}</p>
        ${copy.warning ? `<p class="mw-part-warning">${copy.warning}</p>` : ""}
        ${reason ? `<p class="mw-part-reason" id="mw-part-reason">${reason}</p>` : ""}
        <div class="mw-part-actions">
          <button type="button" class="mw-primary" id="mw-remove-part" ${
            blocked ? 'aria-disabled="true"' : ""
          }>Remove Part</button>
          <button type="button" class="mw-part-close" id="mw-close-part">Close</button>
        </div>
      </div>
    </div>`;
  };

  const applyRemovePart = () => {
    if (inspectedPart == null) return;
    const id = inspectedPart;
    const part = partById(id);
    const reason = removeBlockedReason(state, id);
    if (reason) {
      popoverReason = reason;
      status = reason;
      render();
      return;
    }
    const before = state;
    const next = deletePart(state, id);
    if (next === state) {
      popoverReason = removeBlockedReason(state, id) ?? "You need a Move to remove a part.";
      status = popoverReason;
      render();
      return;
    }
    queueGaugePops(before, next);
    state = next;
    deletedPartThisTurn = true;
    closePopover();
    if (!part.optional) {
      playMotorCue("rud");
      motorHaptic("partDelete");
      startRudBoom();
      status = `RUD! The ${part.name} is required. Restore Part before you Hot-Fire.`;
    } else {
      playMotorCue("partDelete");
      motorHaptic("partDelete");
      status = `Removed the ${part.name}. Later builds this era go faster.`;
    }
    render();
  };

  const bindPartPopover = () => {
    const popover = root.querySelector<HTMLElement>("#mw-part-popover");
    if (!popover) return;
    popover.addEventListener(
      "click",
      (ev) => {
        if (ev.target === popover) {
          closePopover();
          render();
        }
      },
      { signal },
    );
    root.querySelector("#mw-close-part")?.addEventListener(
      "click",
      () => {
        closePopover();
        render();
      },
      { signal },
    );
    root.querySelector("#mw-remove-part")?.addEventListener(
      "click",
      () => {
        unlockMotorAudio();
        applyRemovePart();
      },
      { signal },
    );
    root.querySelector<HTMLButtonElement>("#mw-remove-part")?.focus();
  };

  const eventCardHtml = () => {
    if (!state.pendingEvent) return "";
    const event = decisionEvent(state.pendingEvent.kind, state.pendingEvent.era);
    if (!event) return "";
    const waived = eventCostsWaived(state.budget, event);
    const optionBtn = (id: EventOptionId) => {
      const option = id === "a" ? event.optionA : event.optionB;
      const enabled = canResolveEvent(state, id);
      const costNote =
        waived && (option.effect.budget ?? 0) < 0
          ? " Budget cost waived — you cannot pay either choice."
          : "";
      return `<button type="button" class="mw-event-option" data-event-option="${id}" ${enabled ? "" : "disabled"}>
        <strong>${option.title}</strong>
        <span>${option.blurb}${costNote}</span>
      </button>`;
    };
    return `<div class="mw-event" id="mw-event" role="dialog" aria-modal="true" aria-labelledby="mw-event-title">
      <div class="mw-event-card">
        <p class="mw-kicker">${event.kind === "marathon" ? "Marathon factory choice" : "Era decision"} · ${eraBenchmark(event.era).motor}</p>
        <h2 id="mw-event-title">${event.title}</h2>
        <p>${event.body}</p>
        ${optionBtn("a")}
        ${optionBtn("b")}
      </div>
    </div>`;
  };

  const bindEventCard = () => {
    root.querySelectorAll<HTMLButtonElement>("[data-event-option]").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          unlockMotorAudio();
          const id = btn.dataset.eventOption;
          if (id !== "a" && id !== "b") return;
          if (!canChooseEventOption(state.budget, decisionEvent(state.pendingEvent!.kind, state.pendingEvent!.era)!, id)) {
            status = "That choice needs more Budget.";
            render();
            return;
          }
          const before = state;
          const next = resolveEvent(state, id);
          if (next === state) {
            status = "That choice needs more Budget.";
          } else {
            queueGaugePops(before, next);
            state = next;
            if (state.pendingEvent) {
              const pending = decisionEvent(state.pendingEvent.kind, state.pendingEvent.era);
              status = pending
                ? `${pending.title}. Pick one choice to keep building.`
                : "Choice locked in. Keep building.";
            } else {
              status = "Choice locked in. Keep building.";
            }
          }
          render();
        },
        { signal },
      );
    });
  };

  const renderVictory = () => {
    const q = state.qualificationQuarters[5] ?? state.quarterIndex;
    const delta = victoryDelta(state) ?? ERA5_BENCHMARK_QUARTER - q;
    writeFinishedRun(state);
    const best = readSpeedBest(state.speed);
    const bestLine = best
      ? `Personal best on ${SPEEDS[state.speed].label}: ${formatQuarter(best.bestQuarterIndex)} · ${deltaLabel(best.bestDeltaQuarters)}`
      : `Personal best on ${SPEEDS[state.speed].label}: this run`;
    root.innerHTML = `
      <div class="mw-shell mw-victory">
        <header class="mw-top">
          <p class="mw-kicker">Raptor 3 qualified</p>
          <button type="button" class="mw-exit" id="mw-exit">Exit</button>
        </header>
        <div class="mw-victory-card">
          <p class="mw-fig-badge">FIG. 5 · RAPTOR 3</p>
          <h1>You beat the stand</h1>
          <p>SpaceX benchmark <strong>${formatQuarter(ERA5_BENCHMARK_QUARTER)}</strong></p>
          <p>This run finished <strong>${formatQuarter(q)}</strong></p>
          <p>SpaceX timeline <strong>${deltaLabel(delta)}</strong></p>
          <p id="mw-victory-best">${bestLine}</p>
          <p>Motors built <strong>${state.motorsBuilt}</strong></p>
          <p>5-Step Flow grade <strong>${fiveStepGrade(state)}</strong></p>
          <p class="mw-hint">Question, delete spare parts, simplify, accelerate, then automate. That is the 5-step flow.</p>
          <button type="button" class="mw-primary" id="mw-restart">Restart</button>
          <button type="button" class="mw-primary" id="mw-done">Back to Arcade</button>
        </div>
      </div>
    `;
    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelector("#mw-restart")!.addEventListener("click", beginRun, { signal });
    root.querySelector("#mw-done")!.addEventListener("click", close, { signal });
  };

  document.addEventListener(
    "visibilitychange",
    () => {
      paused = document.visibilityState === "hidden";
      if (paused) {
        firing = false;
        clearPlumeTimer();
        clearGaugePops();
        stopRudBoom();
        pauseMotorAudio();
      } else {
        resumeMotorAudio();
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

  document.addEventListener(
    "keydown",
    (ev) => {
      if (ev.key !== "Escape" || inspectedPart == null) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      closePopover();
      if (document.body.contains(root)) render();
    },
    { signal, capture: true },
  );

  render();
  root.querySelector<HTMLButtonElement>("#mw-start")?.focus();
}
