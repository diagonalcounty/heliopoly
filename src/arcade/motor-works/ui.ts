/**
 * Motor Works overlay (#391 / #392 / #393 / #397 / #398 / #399 / #401). Mounts a self-contained Arcade toy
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
import {
  ASSEMBLY_HINT,
  ASSEMBLY_PARTS,
  ASSEMBLY_SUMMARY,
  ASSEMBLY_WRONG_SOCKET,
  assemblyPart,
  createAssembly,
  flowLitThrough,
  isAssemblyComplete,
  isAssemblyPartId,
  placePart,
  selectPart,
  type AssemblyPartId,
  type AssemblyState,
} from "./assembly";
import { cardBlockReason, cardIsUsable } from "./disabled";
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
import { HELP_TOPICS, helpAriaLabel, isHelpId, type HelpId } from "./help";
import { coachNudge } from "./nudge";
import {
  RESTORE_BANNER_COPY,
  RUD_BOOM_MS,
  canInspectRemove,
  partInspectCopy,
  removeBlockedReason,
  restoreSpotlightOn,
} from "./inspect";
import {
  changedGuideGauge,
  clearGuideDismissal,
  dismissGuide,
  guideCoach,
  isGuideDismissed,
  type GuideGauge,
} from "./onboarding";
import { ERA_PLATE_FALLBACK, ERA_PLATE_SRCS, eraPlateSrc } from "./plates";
import { eraCardCopy, timelineRace } from "./race";
import {
  canChooseEventOption,
  decisionEvent,
  eventCostsWaived,
} from "./events";
import {
  DEFAULT_UI_SPEED,
  ERA5_BENCHMARK_QUARTER,
  PARTS,
  SPEEDS,
  automateNeedsSparesGone,
  canHotFire,
  canResolveEvent,
  canRestorePart,
  classifyFire,
  createInitialState,
  deletePart,
  eraBenchmark,
  fiveStepGrade,
  formatQuarter,
  hotFire,
  isQualificationFire,
  leanStreakOf,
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
import {
  readAssemblyDone,
  readSpeedBest,
  writeAssemblyDone,
  writeFinishedRun,
} from "./storage";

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

const CARD_IDS: ActionCardId[] = [
  "resources",
  "factory",
  "question",
  "simplify",
  "accelerate",
  "automate",
];

const CARD_HELP: Partial<Record<ActionCardId, HelpId>> = {
  question: "question",
  simplify: "simplify",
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

function helpChip(id: HelpId): string {
  return `<button type="button" class="mw-help" data-help="${id}" aria-label="${helpAriaLabel(id)}">?</button>`;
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
  let screen: "start" | "assembly" | "play" | "victory" = "start";
  let assembly: AssemblyState = createAssembly();
  let assemblyReturn: "start" | "play" = "play";
  let assemblyStatus = ASSEMBLY_HINT;
  let assemblyDrag: {
    partId: AssemblyPartId;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null = null;
  let assemblyGhost: HTMLElement | null = null;
  let paused = document.visibilityState === "hidden";
  let plumeTimer: number | null = null;
  let firing = false;
  let holdingFire = false;
  let pushHarder = false;
  let shownPlate = eraPlateSrc(1);
  let deletedPartThisTurn = false;
  let movesMadeThisQuarter = 0;
  let awaitingDateCheck = false;
  let changedGauge: GuideGauge | null = null;
  let pendingGaugePops: GaugeDeltas | null = null;
  let gaugePopTimer: number | null = null;
  let inspectedPart: PartId | null = null;
  let popoverReason: string | null = null;
  let rudBoom = false;
  let rudBoomTimer: number | null = null;
  let helpOpen: HelpId | null = null;
  let howtoOpen = false;
  let guideDismissed = isGuideDismissed();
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

  const clearAssemblyGhost = () => {
    assemblyGhost?.remove();
    assemblyGhost = null;
    assemblyDrag = null;
  };

  const close = () => {
    if (!active) return;
    abort.abort();
    clearPlumeTimer();
    clearGaugePops();
    stopRudBoom();
    closePopover();
    clearAssemblyGhost();
    teardownMotorAudio();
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

  const spareStillOnMotor = () =>
    PARTS.some((part) => part.optional && !state.deletedParts.includes(part.id));

  const coach = () =>
    guideCoach({
      dismissed: guideDismissed,
      quarterIndex: state.quarterIndex,
      movesLeft: state.ap,
      movesMadeThisQuarter,
      awaitingDateCheck,
      quarter0SparePending:
        state.quarterIndex === 0 &&
        !deletedPartThisTurn &&
        spareStillOnMotor() &&
        state.ap > 0 &&
        !state.rud,
    });

  const noteSuccessfulMove = (before: typeof state, after: typeof state) => {
    movesMadeThisQuarter += 1;
    awaitingDateCheck = false;
    changedGauge = changedGuideGauge(gaugeDeltas(before, after));
  };

  const playScroller = () => root.querySelector<HTMLElement>(".mw-play");

  const keepCutawayInView = () => {
    if (screen !== "play") return;
    const inspecting = inspectedPart != null;
    const rud = restoreSpotlightOn(state);
    if (!inspecting && !rud) return;
    const play = playScroller();
    const cutaway = root.querySelector<HTMLElement>(".mw-cutaway");
    if (!play || !cutaway) return;

    const wide = window.innerWidth >= 900;
    let floor = window.innerHeight;
    if (inspecting && !wide) {
      const card = root.querySelector<HTMLElement>(".mw-part-popover-card");
      if (card) floor = Math.min(floor, card.getBoundingClientRect().top);
    }
    if (rud) {
      const dock = root.querySelector<HTMLElement>(".mw-action-dock");
      if (dock) floor = Math.min(floor, dock.getBoundingClientRect().top);
    }

    const pad = 8;
    const box = cutaway.getBoundingClientRect();
    const visibleTop = pad;
    const visibleBottom = Math.max(visibleTop + 44, floor - pad);
    const room = visibleBottom - visibleTop;
    let delta = 0;
    if (box.height > room) {
      delta = box.top - visibleTop;
    } else {
      if (box.bottom > visibleBottom) delta += box.bottom - visibleBottom;
      if (box.top - delta < visibleTop) delta -= visibleTop - (box.top - delta);
    }
    if (delta !== 0) play.scrollTop += delta;
  };

  const render = () => {
    const previousPlay = playScroller();
    const savedPlayTop = previousPlay?.scrollTop ?? 0;
    const savedWindowY = window.scrollY;
    const keepPlayScroll = screen === "play" && !!previousPlay;

    root.classList.toggle("is-paused", paused);
    root.classList.toggle("is-reduced-motion", reducedMotion());
    root.classList.toggle("is-firing", firing && !paused && !reducedMotion());
    root.classList.toggle("is-rud", restoreSpotlightOn(state) && screen === "play");
    root.classList.toggle("is-inspecting", inspectedPart != null && screen === "play");
    root.classList.toggle(
      "is-rud-boom",
      rudBoom && !paused && !reducedMotion() && screen === "play",
    );
    root.classList.toggle(
      "is-rud-stamp",
      restoreSpotlightOn(state) && reducedMotion() && screen === "play",
    );
    if (screen === "start") renderStart();
    else if (screen === "assembly") renderAssembly();
    else if (screen === "victory") renderVictory();
    else renderPlay();

    if (keepPlayScroll) {
      const nextPlay = playScroller();
      if (nextPlay) nextPlay.scrollTop = savedPlayTop;
      if (window.scrollY !== savedWindowY) window.scrollTo(0, savedWindowY);
    }
    keepCutawayInView();
  };

  const beginRun = () => {
    unlockMotorAudio();
    screen = "play";
    state = createInitialState(speed);
    shownPlate = eraPlateSrc(1);
    deletedPartThisTurn = false;
    movesMadeThisQuarter = 0;
    awaitingDateCheck = false;
    changedGauge = null;
    firing = false;
    holdingFire = false;
    pushHarder = false;
    helpOpen = null;
    howtoOpen = false;
    guideDismissed = isGuideDismissed();
    clearGaugePops();
    stopRudBoom();
    closePopover();
    status = "Tap a card or a spare part. Hot-Fire ends the quarter.";
    if (!readAssemblyDone()) {
      assembly = createAssembly();
      assemblyReturn = "play";
      assemblyStatus = ASSEMBLY_HINT;
      screen = "assembly";
    }
    render();
  };

  const openAssemblyReplay = () => {
    unlockMotorAudio();
    howtoOpen = false;
    helpOpen = null;
    closePopover();
    assembly = createAssembly();
    assemblyReturn = screen === "play" ? "play" : "start";
    assemblyStatus = ASSEMBLY_HINT;
    screen = "assembly";
    render();
  };

  const leaveAssembly = () => {
    writeAssemblyDone();
    clearAssemblyGhost();
    if (assemblyReturn === "start") {
      screen = "start";
    } else {
      screen = "play";
    }
    render();
  };

  const personalBestLine = (forSpeed: GameSpeed): string => {
    const best = readSpeedBest(forSpeed);
    if (!best) {
      return `No personal best on ${SPEEDS[forSpeed].label} yet. Finish Raptor 3 to set one.`;
    }
    const parts =
      best.fewestParts != null ? ` · Fewest Parts ${best.fewestParts}` : "";
    return `Personal best on ${SPEEDS[forSpeed].label}: ${formatQuarter(best.bestQuarterIndex)} · ${deltaLabel(best.bestDeltaQuarters)} versus SpaceX${parts}.`;
  };

  const speedHint = (forSpeed: GameSpeed): string => {
    if (forSpeed === "quick") {
      return "Quick: a short race. 3 Moves each quarter, cheaper builds, and a safer Reliability line.";
    }
    if (forSpeed === "marathon") {
      return "Marathon: 2 Moves each quarter, slower builds, tighter Budget, and one extra factory choice in each era.";
    }
    return "Standard: the original pace. 2 Moves each quarter.";
  };

  const howtoDrawerHtml = () => {
    if (!howtoOpen) return "";
    return `<div class="mw-howto" id="mw-howto" role="dialog" aria-modal="true" aria-labelledby="mw-howto-title">
      <div class="mw-howto-card">
        <h2 id="mw-howto-title">How to Play</h2>
        <ol class="mw-howto-steps">
          <li>Pick your moves.</li>
          <li>Watch the gauges jump.</li>
          <li>Hot-Fire, then see if you beat SpaceX's date.</li>
        </ol>
        <button type="button" class="mw-primary" id="mw-howto-replay">Show the coach again</button>
        <button type="button" class="mw-secondary" id="mw-howto-see-motor" data-replay-assembly>
          See how a motor works
        </button>
        <button type="button" class="mw-howto-close" id="mw-howto-close">Close</button>
      </div>
    </div>`;
  };

  const explainHtml = () => {
    if (!helpOpen) return "";
    const topic = HELP_TOPICS[helpOpen];
    return `<div class="mw-explain" id="mw-explain" role="dialog" aria-label="${helpAriaLabel(helpOpen)}">
      <p id="mw-explain-text">${topic.sentence}</p>
      <button type="button" class="mw-explain-close" id="mw-explain-close">Close</button>
    </div>`;
  };

  const bindHowto = () => {
    root.querySelector("#mw-howto-open")?.addEventListener(
      "click",
      () => {
        howtoOpen = true;
        helpOpen = null;
        closePopover();
        render();
      },
      { signal },
    );
    root.querySelector("#mw-howto-close")?.addEventListener(
      "click",
      () => {
        howtoOpen = false;
        render();
      },
      { signal },
    );
    root.querySelector("#mw-howto-replay")?.addEventListener(
      "click",
      () => {
        clearGuideDismissal();
        guideDismissed = false;
        if (screen === "play" && (state.quarterIndex <= 2 || awaitingDateCheck)) {
          howtoOpen = false;
        }
        render();
      },
      { signal },
    );
  };

  const bindHelp = () => {
    root.querySelectorAll<HTMLButtonElement>("[data-help]").forEach((btn) => {
      btn.addEventListener(
        "click",
        (event) => {
          event.stopPropagation();
          const id = btn.dataset.help ?? "";
          if (!isHelpId(id)) return;
          helpOpen = helpOpen === id ? null : id;
          closePopover();
          render();
        },
        { signal },
      );
    });
    root.querySelector("#mw-explain-close")?.addEventListener(
      "click",
      (event) => {
        event.stopPropagation();
        helpOpen = null;
        render();
      },
      { signal },
    );
    root.querySelector("#mw-explain")?.addEventListener(
      "click",
      (event) => event.stopPropagation(),
      { signal },
    );
  };

  const bindCoach = () => {
    root.querySelector("#mw-coach-skip")?.addEventListener(
      "click",
      () => {
        dismissGuide();
        guideDismissed = true;
        awaitingDateCheck = false;
        render();
      },
      { signal },
    );
    root.querySelector("#mw-coach")?.addEventListener(
      "click",
      () => {
        if (!awaitingDateCheck) return;
        awaitingDateCheck = false;
        render();
      },
      { signal },
    );
  };

  const renderStart = () => {
    root.innerHTML = `
      <div class="mw-shell mw-start">
        <header class="mw-top">
          <p class="mw-kicker">Arcade · Motor Works</p>
          <div class="mw-top-actions">
            <button type="button" class="mw-howto-open" id="mw-howto-open">How to Play</button>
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
          <button type="button" class="mw-secondary" id="mw-see-motor" data-replay-assembly>
            See how a motor works
          </button>
        </div>
        ${howtoDrawerHtml()}
      </div>
    `;
    bindMute();
    bindHowto();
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
    bindAssemblyReplay();
  };

  const bindAssemblyReplay = () => {
    root.querySelectorAll<HTMLButtonElement>("[data-replay-assembly]").forEach((btn) => {
      btn.addEventListener("click", openAssemblyReplay, { signal });
    });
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

  const applyAssemblyPlace = (partId: string, socketId: string) => {
    const next = placePart(assembly, partId, socketId);
    if (next === assembly) return;
    assembly = next;
    if (assembly.rejected) {
      assemblyStatus = ASSEMBLY_WRONG_SOCKET;
    } else if (assembly.lastPlaced) {
      assemblyStatus = assemblyPart(assembly.lastPlaced).teach;
      if (isAssemblyComplete(assembly)) writeAssemblyDone();
    }
    render();
  };

  const assemblyBlueprintSvg = () => `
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

  const renderAssembly = () => {
    const complete = isAssemblyComplete(assembly);
    const doneLabel = assemblyReturn === "start" ? "Back to Start" : "Start Turn 1";
    root.innerHTML = `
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
          <p class="mw-hint">Place the 4 parts on the glowing blueprint. Any order is fine.</p>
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
              const waiting = !!assembly.selected && !placed;
              return `<button type="button" class="mw-socket mw-socket-${part.id} ${placed ? "is-placed" : ""} ${waiting ? "is-target" : ""}"
                data-socket="${part.id}"
                aria-label="${placed ? `${part.name} placed` : `${part.name} outline`}"
                ${placed ? "disabled" : ""}>
                <span>${part.name}</span>
              </button>`;
            }).join("")}
          </div>
        </div>
        <p class="mw-status" id="mw-assembly-status" aria-live="polite">${assemblyStatus}</p>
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
                aria-pressed="${selected}">
                ${part.name}
              </button>`;
            })
            .join("")}
        </div>
        ${
          complete
            ? `<button type="button" class="mw-primary" id="mw-assembly-done">${doneLabel}</button>`
            : ""
        }
      </div>
    `;

    bindMute();
    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelector("#mw-assembly-skip")!.addEventListener(
      "click",
      () => {
        unlockMotorAudio();
        leaveAssembly();
      },
      { signal },
    );
    root.querySelector("#mw-assembly-done")?.addEventListener(
      "click",
      () => {
        unlockMotorAudio();
        leaveAssembly();
      },
      { signal },
    );
    bindAssemblyInteractions();
  };

  const bindAssemblyInteractions = () => {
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
      btn.addEventListener(
        "pointerdown",
        (event) => {
          const partId = btn.dataset.assemblyPart;
          if (!partId || !isAssemblyPartId(partId) || assembly.placed[partId]) return;
          unlockMotorAudio();
          event.preventDefault();
          btn.setPointerCapture(event.pointerId);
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
          if (!assemblyDrag.moved && dx * dx + dy * dy < 64) return;
          assemblyDrag.moved = true;
          if (!assemblyGhost) {
            assemblyGhost = document.createElement("div");
            assemblyGhost.className = "mw-assembly-ghost";
            assemblyGhost.textContent = assemblyPart(assemblyDrag.partId).name;
            root.appendChild(assemblyGhost);
          }
          moveGhost(event.clientX, event.clientY);
        },
        { signal },
      );
      const endDrag = (event: PointerEvent) => {
        if (!assemblyDrag || assemblyDrag.pointerId !== event.pointerId) return;
        const drag = assemblyDrag;
        const wasMoved = drag.moved;
        clearAssemblyGhost();
        if (!wasMoved) {
          unlockMotorAudio();
          assembly = selectPart(assembly, drag.partId);
          assemblyStatus = `Selected ${assemblyPart(drag.partId).name}. Tap the outline with the same name.`;
          render();
          return;
        }
        const socketId = socketFromPoint(event.clientX, event.clientY);
        if (socketId) applyAssemblyPlace(drag.partId, socketId);
        else render();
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
        "click",
        () => {
          const socketId = btn.dataset.socket;
          if (!socketId || !assembly.selected) return;
          unlockMotorAudio();
          applyAssemblyPlace(assembly.selected, socketId);
        },
        { signal },
      );
    });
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
    const nudge = coachNudge(state);
    const nudgeOn = nudge.movesLeft && !state.rud && !state.pendingEvent;
    const watchGauge = step?.step === "watch" ? changedGauge : null;
    const race = timelineRace(state, readSpeedBest(state.speed));
    const lean = leanStreakOf(state);
    const qualifyFire = isQualificationFire(state);
    const firePreview = classifyFire(state, pushHarder);
    root.innerHTML = `
      <div class="mw-shell mw-play">
        <header class="mw-top mw-play-top">
          <div class="mw-stat" data-stat="budget"><span>Budget ${helpChip("budget")}</span><strong>${state.budget}</strong></div>
          <div class="mw-stat ${step?.step === "date" ? "is-coach" : ""}" data-stat="date"><span>Date</span><strong>${formatQuarter(state.quarterIndex)}</strong></div>
          <div class="mw-stat"><span>Era</span><strong>${state.era} · ${era.motor}</strong></div>
          <div class="mw-stat ${step?.step === "date" ? "is-coach" : ""}" data-stat="spacex"><span>SpaceX</span><strong>${deltaLabel(delta)}</strong></div>
          <div class="mw-top-actions">
            <button type="button" class="mw-howto-open" id="mw-howto-open">How to Play</button>
            <button type="button" class="mw-mute" id="mw-mute">Sound on</button>
            <button type="button" class="mw-exit" id="mw-exit">Exit</button>
          </div>
        </header>
        ${
          step
            ? `<div class="mw-coach-wrap">
                <p class="mw-coach" id="mw-coach" aria-live="polite">${step.sentence}</p>
                <button type="button" class="mw-coach-skip" id="mw-coach-skip">Skip</button>
              </div>`
            : ""
        }
        <section class="mw-race" id="mw-race" aria-label="SpaceX versus you race from 2002 to 2026">
          <div class="mw-race-ends" aria-hidden="true">
            <span>2002</span>
            <span>2026</span>
          </div>
          <div class="mw-race-track">
            ${race.pins
              .map(
                (pin) => `<span class="mw-race-pin" data-race-pin="${pin.era}" data-quarter="${pin.quarterIndex}" style="left:${pin.percent}%" aria-label="${pin.motor}, SpaceX ${pin.spacexDate}">
                  <i></i>
                  <b class="mw-race-pin-full">${pin.motor}</b>
                  <b class="mw-race-pin-short">${pin.shortMotor}</b>
                </span>`,
              )
              .join("")}
            ${race.qualifiedMarks
              .map(
                (mark) => `<span class="mw-race-qual" data-race-qual="${mark.era}" data-quarter="${mark.quarterIndex}" style="left:${mark.percent}%" aria-label="You qualified ${mark.motor} in ${formatQuarter(mark.quarterIndex)}"></span>`,
              )
              .join("")}
            ${
              race.ghostPercent != null
                ? `<span class="mw-race-marker mw-race-ghost" data-race-ghost data-percent="${race.ghostPercent}" style="left:${race.ghostPercent}%" aria-label="Personal best ghost">Best</span>`
                : ""
            }
            <span class="mw-race-marker mw-race-spacex" data-race-spacex data-quarter="${race.quarterIndex}" data-percent="${race.spacexPercent}" style="left:${race.spacexPercent}%" aria-label="SpaceX now, ${formatQuarter(race.quarterIndex)}, ${race.spacexByNow}">SpaceX</span>
            <span class="mw-race-marker mw-race-you" data-race-you data-quarter="${race.quarterIndex}" data-percent="${race.youPercent}" style="left:${race.youPercent}%" aria-label="You now, ${race.youMotor}, build progress">You</span>
          </div>
          <p class="mw-race-you-label">You: ${race.youMotor}</p>
          <p class="mw-race-spacex-label">SpaceX by now: ${race.spacexByNow}</p>
          <p class="mw-race-delta">${era.motor} date: ${deltaLabel(delta)}</p>
          <p class="mw-race-callout" id="mw-race-callout">${race.callout}</p>
        </section>
        <div class="mw-gauges" aria-label="Motor gauges">
          <div data-gauge="thrust" class="${watchGauge === "thrust" ? "is-coach" : ""} ${nudgeOn && nudge.laggingGauge === "thrust" ? "is-nudge" : ""}"><span>Thrust ${helpChip("thrust")}</span><b>${state.thrust}</b><i>need ${era.thrustMin}</i></div>
          <div data-gauge="flow" class="${watchGauge === "flow" ? "is-coach" : ""} ${nudgeOn && nudge.laggingGauge === "flow" ? "is-nudge" : ""}"><span>Flow ${helpChip("flow")}</span><b>${state.flow}</b><i>need ${era.flowMin}</i></div>
          <div data-gauge="reliability" class="${watchGauge === "reliability" ? "is-coach" : ""} ${nudgeOn && nudge.laggingGauge === "reliability" ? "is-nudge" : ""}"><span>Reliability ${helpChip("reliability")}</span><b>${state.reliability}</b><i>need ${era.reliabilityMin}</i></div>
          <div data-gauge="build" class="${watchGauge === "build" ? "is-coach" : ""} ${nudgeOn ? "is-nudge-moves" : ""}"><span>Build ${helpChip("moves")}</span><b>${state.progress}%</b><i data-moves="left">${movesLeftLabel(state.ap)}</i></div>
        </div>
        <section class="mw-next-goal" id="mw-next-goal" aria-label="Next Engine Goal">
          <p class="mw-next-goal-label">Next Engine Goal ${helpChip("eraGoal")}</p>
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
                <span>${st.name}${st.bottleneck ? ` ${helpChip("bottleneck")}` : ""}</span>
                <b>${st.throughput}</b>
                ${st.bottleneck ? `<em>BOTTLENECK</em>` : ""}
              </div>`,
            )
            .join("")}
        </div>
        <div class="mw-stand">
          <p class="mw-fig-badge mw-fig-stand">${era.figLabel}</p>
          <div class="mw-cutaway ${lean > 0 ? `is-lean-${lean}` : ""}">
            <div class="mw-plate">
              <img class="mw-plate-img" src="${plateSrc}" width="864" height="1152" alt="Patent cutaway of the ${era.motor} motor on the test stand" />
              ${PARTS.map((part) => {
                const pos = nodePos(state.era, part.id);
                const deleted = state.deletedParts.includes(part.id);
                const kind = part.optional ? "optional spare" : "required";
                const coachDelete = step?.step === "spare" && part.optional && !deleted;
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
          lean > 0 || state.overdriveFlash || state.lineJam
            ? `<div class="mw-combo-row" aria-live="polite">
          ${lean > 0 ? `<span class="mw-lean-badge" id="mw-lean-badge">Lean Streak x${lean}</span>` : ""}
          ${state.overdriveFlash ? `<span class="mw-overdrive-badge" id="mw-overdrive-badge">OVERDRIVE!</span>` : ""}
          ${state.lineJam ? `<span class="mw-jam-badge" id="mw-jam-badge">Line jam — Delete spares first!</span>` : ""}
        </div>`
            : ""
        }
        <div class="mw-status-row">
          <p class="mw-status" id="mw-status" aria-live="polite">${status}</p>
          ${helpChip("rud")}
        </div>
        <div class="mw-cards ${step?.step === "pick" ? "is-coach" : ""}">
          ${CARD_IDS
            .map((id) => {
              const copy = eraCardCopy(state.era, id);
              const usable = cardIsUsable(state, id);
              const helpId = CARD_HELP[id];
              const spareWarn =
                id === "automate" && automateNeedsSparesGone(state)
                  ? `<em class="mw-card-warn">Delete spares first!</em>`
                  : "";
              return `<div class="mw-card-wrap">
                <button type="button" class="mw-card ${step?.step === "pick" && usable ? "is-coach" : ""} ${
                  id === "automate" && automateNeedsSparesGone(state) ? "is-warn" : ""
                }" data-card="${id}" aria-disabled="${usable ? "false" : "true"}">
                  <small>${copy.family}</small>
                  <strong>${copy.title}</strong>
                  <span>${copy.blurb}</span>
                  ${spareWarn}
                </button>
                ${helpId ? helpChip(helpId) : ""}
              </div>`;
            })
            .join("")}
        </div>
        <div class="mw-action-dock">
          ${
            restoreSpotlightOn(state)
              ? `<p class="mw-restore-banner" id="mw-restore-banner">${RESTORE_BANNER_COPY}</p>`
              : ""
          }
          ${
            ctaRestore
              ? ""
              : `<div class="mw-fire-tools">
            <div class="mw-pressure ${holdingFire ? "is-holding" : ""} ${qualifyFire ? "is-qualify" : ""}" id="mw-pressure" aria-hidden="true">
              <span class="mw-pressure-label">${qualifyFire ? "Qualification Fire" : "Hold to Fire"}</span>
              <i class="mw-pressure-needle"></i>
            </div>
            <button type="button" class="mw-push-harder ${pushHarder ? "is-on" : ""}" id="mw-push-harder" aria-pressed="${pushHarder ? "true" : "false"}">
              Push It Harder
            </button>
            <p class="mw-fire-preview">${
              qualifyFire
                ? "Qualification Fire — this burn can lock in the motor."
                : firePreview === "close"
                  ? "Spare parts or thin Reliability: this could be a Close Call."
                  : firePreview === "blowup"
                    ? "Reliability is too low. This burn can Blow-Up."
                    : "Reliability looks ready for a Clean Burn."
            }</p>
          </div>`
          }
          <button type="button" class="mw-primary mw-cta ${step?.step === "hotfire" ? "is-coach" : ""} ${
            ctaRestore ? "is-restore" : ""
          } ${qualifyFire && !ctaRestore ? "is-qualify" : ""} ${holdingFire ? "is-holding" : ""}" id="mw-cta" ${
            ctaRestore ? (canRestorePart(state) ? "" : "disabled") : canHotFire(state) ? "" : "disabled"
          }>
            ${ctaRestore ? "Restore Part" : "Hot-Fire"}
          </button>
        </div>
        ${partPopoverHtml()}
        ${explainHtml()}
        ${howtoDrawerHtml()}
        ${eventCardHtml()}
      </div>
    `;

    bindMute();
    bindHowto();
    bindHelp();
    bindCoach();
    const plateImg = root.querySelector<HTMLImageElement>(".mw-plate-img");
    if (plateImg) bindPlate(plateImg, state.era);
    bindEventCard();
    bindAssemblyReplay();
    bindFireTools();
    paintGaugePops();

    root.querySelector("#mw-exit")!.addEventListener("click", close, { signal });
    root.querySelectorAll<HTMLButtonElement>("[data-card]").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          unlockMotorAudio();
          helpOpen = null;
          const card = btn.dataset.card as ActionCardId;
          const blocked = cardBlockReason(state, card);
          if (blocked) {
            status = blocked;
            render();
            return;
          }
          const before = state;
          const next = playCard(state, card);
          if (next === state) {
            status = cardBlockReason(state, card) ?? "That card needs more Budget or a Move.";
          } else {
            const wasted =
              next.fiveStep.lockedInWaste > state.fiveStep.lockedInWaste;
            queueGaugePops(before, next);
            state = next;
            noteSuccessfulMove(before, next);
            if (card === "automate" && wasted) {
              status = "Line jam! Delete spares first! The factory can recover.";
            } else if (next.overdriveFlash) {
              status = "OVERDRIVE! The 5-step chain just boosted Build and Thrust.";
            } else if (card === "factory") {
              status = "Bottleneck cleared. Flow is how fast the factory can work.";
            } else {
              status = `${eraCardCopy(state.era, card).title} done. ${movesLeftLabel(state.ap)}`;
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
          helpOpen = null;
          howtoOpen = false;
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
        helpOpen = null;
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
        const beforeQuarter = state.quarterIndex;
        const next = hotFire(state, { pushHarder });
        if (next === state) return;
        const didRud = next.rud && !beforeRud;
        const qualified = next.era !== beforeEra || next.phase === "victory";
        firing = !didRud;
        holdingFire = false;
        queueGaugePops(before, next);
        state = next;
        deletedPartThisTurn = false;
        movesMadeThisQuarter = 0;
        changedGauge = null;
        awaitingDateCheck = !guideDismissed && beforeQuarter <= 2;
        if (didRud) {
          playMotorCue("rud");
          startRudBoom();
          closePopover();
          status = "Blow-Up. The motor broke on the stand. Restore Part.";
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
            awaitingDateCheck = false;
            render();
            return;
          }
          if (qualified) {
            shownPlate = eraPlateSrc(beforeEra);
            status = `Qualification Fire held. ${eraBenchmark(beforeEra).motor} qualified. Next motor: ${eraBenchmark(next.era).motor}.`;
          } else if (next.lastFireOutcome === "close") {
            status = `Close Call. Held together! ${formatQuarter(state.quarterIndex)}. ${movesReadyLabel(state.ap)}`;
          } else {
            status = `Clean Burn. ${formatQuarter(state.quarterIndex)}. ${movesReadyLabel(state.ap)}`;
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

  const bindFireTools = () => {
    const pushBtn = root.querySelector<HTMLButtonElement>("#mw-push-harder");
    pushBtn?.addEventListener(
      "click",
      () => {
        unlockMotorAudio();
        pushHarder = !pushHarder;
        status = pushHarder
          ? "Push It Harder is on. Reliability drops, Build can surge."
          : "Push It Harder is off. Safer burn, smaller Build gain.";
        render();
      },
      { signal },
    );
    const cta = root.querySelector<HTMLButtonElement>("#mw-cta");
    if (!cta || state.rud) return;
    const startHold = () => {
      if (!canHotFire(state) || firing) return;
      holdingFire = true;
      root.classList.add("is-holding-fire");
      const needle = root.querySelector(".mw-pressure-needle");
      needle?.classList.add("is-shaking");
    };
    const endHold = () => {
      holdingFire = false;
      root.classList.remove("is-holding-fire");
    };
    cta.addEventListener("pointerdown", startHold, { signal });
    cta.addEventListener("pointerup", endHold, { signal });
    cta.addEventListener("pointerleave", endHold, { signal });
    cta.addEventListener("pointercancel", endHold, { signal });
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
    noteSuccessfulMove(before, next);
    closePopover();
    if (!part.optional) {
      playMotorCue("rud");
      motorHaptic("partDelete");
      startRudBoom();
      status = `RUD! The ${part.name} is required. Restore Part before you Hot-Fire.`;
    } else {
      playMotorCue("partDelete");
      motorHaptic("partDelete");
      status = `Removed the ${part.name}. Lean Streak x${leanStreakOf(state)}. The motor is lighter.`;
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
    root.querySelector<HTMLButtonElement>("#mw-close-part")?.focus({ preventScroll: true });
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
          <p>Fewest Parts this run <strong>${state.fewestParts}</strong></p>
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

  root.addEventListener(
    "click",
    (event) => {
      if (!helpOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-help], #mw-explain")) return;
      helpOpen = null;
      if (document.body.contains(root)) render();
    },
    { signal },
  );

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
