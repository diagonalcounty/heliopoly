import {
  BOTEVO_IMPACT_MS,
  BOTEVO_RING_TOTAL_MS,
  botEvoGrowActive,
  botEvoRingActive,
  botEvoRingResumeDelay,
  startBotEvoQueueRing,
  botEvoGrowResumeDelay,
  clearBotEvoGrow,
  newBotEvoGrowState,
  startBotEvoQueueGrow,
  syncBotEvoGrow,
} from "./lab/botEvoGrow";
import { createEnhancedBoard, prefersReducedMotion } from "./journey/enhancedBoard";
import {
  aiPauseBaseMs,
  bobActive,
  bobOffset,
  drawSpotlight,
  handoffText,
  planHandoff,
  rocketLook,
  turnKey,
  vignetteVisible,
  FADE_BASE_MS,
} from "./journey/turnSpotlight";
import { createTurnOverlays } from "./journey/turnOverlays";
import { boardToScreen } from "./journey/camera";
import { createTravelDice, dicePlan, type Rect } from "./journey/travelDice";
import { type Beat, planBeat } from "./journey/cameraBeats";
import { extractBoardDeltas } from "./journey/boardDeltas";
import { createDeltaFx, fxPlan, type FxAnchor } from "./journey/deltaFx";
import { createFxDeferrer } from "./journey/fxLifecycle";
import { createAmbientLoop, ringDriftOffset, sunShimmer } from "./journey/ambientLoop";
import { createMilestoneFx } from "./journey/milestoneFx";
import {
  EARTH_NODE_ID,
  JOURNEY_CUE_HAPTIC,
  celebrationPlan,
  completedRotation,
  deltaCues,
  flourishPlan,
  type JourneyCueName,
} from "./journey/milestones";
import type { BoardDeltas } from "./journey/boardDeltas";
import {
  type FrameKind,
  planClash,
  planEventFrame,
  planRelease,
  shoveFromNode,
} from "./journey/eventFraming";
import { heuristicAI } from "./core/agents";
import { cue } from "./audio";
import { installAudioUnlock, unlockAudio } from "./audio/sfx";
import { isSoundOn, setSoundOn } from "./audio/settings";

import { createV0Board, getNode, isPurchasable, nodeList } from "./core/board";
import { formatMoney } from "./core/currency";
import { SYSTEMS, type SystemId } from "./core/systems";
import {
  LANE_STROKE_WIDTH,
  laneStrokeStyle,
  sampleLaneCurve,
  sampleLanePolyline,
} from "./core/laneCurve";
import {
  RING_BAND_INNER_ALPHA,
  RING_BAND_OUTER_ALPHA,
  RING_DASH_ALPHA,
  RING_LEGACY_BLUE_ALPHA,
  RING_OPACITY_DEFAULT,
  SYSTEM_RING_STYLES,
  fillRingBand,
  ringPaintAlpha,
  strokeDashedRing,
} from "./core/ringBands";
import { walkMovePath } from "./core/path";
import { breakIndexFor, createHopFx, drawHopFxUnder, runArcHops, type Pt } from "./journey/arcHops";
import { PROPELLANTS } from "./core/propellant";
import {
  DUEL_HINT,
  DUEL_PICKS_HIDDEN,
  DUEL_PICKS_LOCKED,
  DUEL_ROLL_LABEL,
  DUEL_TIE_HEADLINE,
  DUEL_TITLE,
  duelPunchLine,
  prevailsHeadline,
  winsHeadline,
} from "./core/pilotCopy";
import { rocketTitle, sanitizePilotName } from "./core/pilotNames";
import { goingUnderFlags } from "./core/goingUnder";
import { assetSheetRows } from "./core/claimLedger";
import { recordJourneyWin } from "./core/journeyRecord";
import {
  applyAction,
  resolveCharterChoiceIfAi,
  depotPlaceCashCost,
  effectiveBreakFuelCost,
  effectiveMoveDirection,
  getLegalActions,
  humanAuctionNeedsInput,
  meanDiceTotal,
  netWorth,
  rankings,
  resignGame,
  resolveDuelAiFully,
  vibeKickTargets,
} from "./core/rules";
import {
  isOlbersStation,
  stealableClaims,
} from "./core/turnClock";
import {
  GAMEPLAY_MODE_KEY,
  GAMEPLAY_MODES,
  modeDef,
  modeSelectLabel,
  parseStoredMode,
  type GameplayModeId,
} from "./core/gameplayMode";
import { createGame, currentPlayer } from "./core/state";
import {
  normalizeAiDifficulty,
  type AiDifficulty,
  type DuelStance,
  type GameState,
  type DuelResult,
  type Player,
  type PlayerAction,
  type PropellantId,
} from "./core/types";
import {
  bodyRadius,
  drawBodyIcon,
  drawClaimHalo,
  drawFuelDepotIcon,
  drawRocketToken,
} from "./bodyIcons";
import { inspectBody } from "./core/inspect";
import { mountHandbook } from "./handbook/handbook";
import { mountDossier } from "./dossier";
import {
  LAB_GROUP_BLURBS,
  LAB_GROUP_LABELS,
  LAB_SCENARIOS,
  getLabScenario,
  labScenarioAvailable,
  type LabScenario,
  type LabScenarioGroup,
} from "./lab/scenarios";
import {
  isLabUnlocked,
  isOperatorExperimentGroup,
  readArcadeSessionsCompleted,
  recordArcadeSessionExit,
  scenarioShelf,
  scenariosForShelf,
} from "./lab/doors";
import {
  closeMotorWorks,
  isMotorWorksOpen,
  openMotorWorks as mountMotorWorks,
} from "./arcade/motor-works/ui";
import {
  applyCompareChoice,
  MAX_COMPARE_ROUNDS,
  SAME_LEAD_HINT,
  playAgainCompareDrill,
  resetCompareDrill,
  startCompareDrill,
  useCompareHint,
  type CompareDrillState,
  type CompareSide,
} from "./lab/easternArabicCompare";
import {
  compareHint,
  formatNumberScript,
  NUMBER_SCRIPT_PACKS,
  STANDALONE_TO_SCRIPT,
  type NumberScriptId,
} from "./lab/numberScripts";
import {
  BOT_ROWS,
  DIR_E,
  DIR_N,
  DIR_S,
  DIR_W,
  aimColumn,
  clearJustRecycled,
  fallingOccupies,
  gravityMs,
  hardDrop,
  liveChainCells,
  connectorKind,
  eggTokenSvg,
  queueMosaicSpin,
  queuePixelStrength,
  SHELL_FILL,
  quotaForState,
  runLevelLine,
  clearBotEvoSave,
  readBotEvoSave,
  resumeAfterMorph,
  socketJoins,
  startBotEvo,
  tick,
  writeBotEvoSave,
  type BotEvoSave,
  type BotGrid,
  type BotStage,
  type BotState,
  type PieceId,
  type QueueMosaicSpin,
  type RecycledBot,
  BOT_QUEUE,
} from "./lab/botEvolution";
import {
  BOTEVO_KEEP_GOING,
  BOTEVO_RESUME_LINE,
  BOTEVO_SAVE_ARIA,
  BOTEVO_START_OVER,
  connectLabel,
  playHint,
  stageTeach,
} from "./lab/botEvoCopy";
import {
  boardGrowHtml,
  connectDemoHtml,
  joinRowHtml,
} from "./lab/botEvoTutorial";
import {
  BotEvoFaceDirector,
  appendBotFace,
  type FaceHost,
} from "./lab/botevoFaces";
import {
  PIPE_GRID,
  cellKind,
  flowFromTank,
  playAgainPipes,
  rotateTile,
  startPipes,
  type PipeState,
} from "./lab/backupFuelPipes";
import {
  EMPTY,
  continueTiles,
  isAdjacentToEmpty,
  levelLabel,
  nextLevel,
  playAgainTiles,
  slideTile,
  startTiles,
  tilesEndLine,
  tilesHint,
  type TileState,
} from "./lab/slidingTiles";
import { buildResultsCard } from "./lab/resultsCard";
import {
  URP_BARS_TO_PROMOTE,
  URP_MAX_CLEARANCES,
  URP_STAGES,
  URP_TOWER_BLURB,
  URP_TOWER_TITLE,
  acknowledgeDeparture,
  acknowledgePromotion,
  assignUrpTower,
  barQuota,
  formatUrpTowerMeter,
  formatUrpTowerStatus,
  handleTimeout,
  setUrpLayoutCap,
  stageConfig,
  startUrpTower,
  urpRuleText,
  urpStageHint,
  urpTowerLevelLabel,
  urpTowerStatsLine,
  type UrpTowerState,
} from "./lab/urpTower";
import {
  DESERET_HINT,
  DESERET_INVENTORY,
  DESERET_KICKER,
  DESERET_LOSE_TITLE,
  DESERET_TITLE,
  ROUND_LENGTH as DESERET_ROUND,
  advanceDeseret,
  applyDeseretChoice,
  deseretLoseBlurb,
  deseretWinBlurb,
  glyphChar,
  playAgainDeseret,
  startDeseretMatch,
  tickPreview,
  type DeseretState,
} from "./lab/deseretMatch";
import type { Board } from "./core/types";
import { submitGameTelemetry } from "./telemetry";

let state: GameState | null = null;
let visualNode: Record<string, string> = {};
let animating = false;
/** Last board projector for hit-testing hover */
let lastProject:
  | null
  | {
      project: (x: number, y: number) => { x: number; y: number };
      board: Board;
    } = null;

/** Travel path preview after roll (#15) — hit targets for click-to-land. */
type RouteStopHit = {
  stopIndex: number;
  nodeId: string;
  moveSteps: number;
  breakSpaces: number;
  breakFuel: number;
  affordable: boolean;
  x: number;
  y: number;
};
type RouteSegHit = {
  stopIndex: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
let lastRoutePreview: {
  color: string;
  selectedBreak: number;
  total: number;
  stops: RouteStopHit[];
  segs: RouteSegHit[];
  poly: { x: number; y: number }[];
} | null = null;
/** Hovered stop along path (not body inspect). */
let routeHoverStop: number | null = null;

/** Enhanced Board arc-hop effects (#373). Empty/unused in Classic. */
const hopFx = createHopFx();
/** Lane geometry from the last board draw, so hops follow the drawn curves. */
let lastLanes: {
  edgeIndexByKey: Map<string, number>;
  sun: Pt;
  project: (x: number, y: number) => Pt;
  board: Board;
} | null = null;

const DWELL_STOP_MS = 420;
const DWELL_PASS_MS = 140;
const DWELL_AI_STOP_MS = 280;
const DWELL_AI_PASS_MS = 90;
const AI_ACTION_PAUSE_MS = 160;
const DICE_FRAME_MS = 55;
const DICE_FRAMES = 12;

/** Player preference: hop / dice / AI pacing (#10). */
const ANIM_SPEED_KEY = "heliopoly-anim-speed";
type AnimSpeedId = "slow" | "normal" | "fast" | "instant";
const ANIM_SPEED_MULT: Record<AnimSpeedId, number> = {
  slow: 1.65,
  normal: 1,
  fast: 0.42,
  instant: 0,
};

function isAnimSpeedId(v: string | null): v is AnimSpeedId {
  return v === "slow" || v === "normal" || v === "fast" || v === "instant";
}

function loadAnimSpeed(): AnimSpeedId {
  try {
    const raw = localStorage.getItem(ANIM_SPEED_KEY);
    if (isAnimSpeedId(raw)) return raw;
  } catch {
    /* private mode */
  }
  return "normal";
}

let animSpeed: AnimSpeedId = loadAnimSpeed();

function saveAnimSpeed(id: AnimSpeedId): void {
  animSpeed = id;
  try {
    localStorage.setItem(ANIM_SPEED_KEY, id);
  } catch {
    /* ignore */
  }
}

/** Player preference: which ruleset to load (#132). Unshipped ids fall back to V1. */
function loadGameplayMode(): GameplayModeId {
  try {
    const raw = localStorage.getItem(GAMEPLAY_MODE_KEY);
    const id = parseStoredMode(raw);
    if (modeDef(id).shipped) {
      if (raw !== id) {
        localStorage.setItem(GAMEPLAY_MODE_KEY, id);
      }
      return id;
    }
    localStorage.setItem(GAMEPLAY_MODE_KEY, "v1");
    return "v1";
  } catch {
    /* private mode */
  }
  return "v1";
}

let gameplayMode: GameplayModeId = loadGameplayMode();

function saveGameplayMode(id: GameplayModeId): void {
  gameplayMode = id;
  try {
    localStorage.setItem(GAMEPLAY_MODE_KEY, id);
  } catch {
    /* ignore */
  }
}

function paintGameplayModeSelect(sel: HTMLSelectElement): void {
  sel.replaceChildren();
  for (const def of GAMEPLAY_MODES) {
    const opt = document.createElement("option");
    opt.value = def.id;
    opt.textContent = modeSelectLabel(def.id);
    opt.disabled = !def.shipped;
    sel.appendChild(opt);
  }
  sel.value = gameplayMode;
}

/**
 * Player preference: scale system ring band + dashed opacity (#101).
 * Peak constants = true max (slider 100%). Default slider = 50% = preferred look.
 * 0 = hidden; 100% ≈ 2× preferred (not the old over-bright peak).
 */
const RING_OPACITY_KEY = "heliopoly-ring-opacity-v3";

function loadRingOpacityScale(): number {
  try {
    const raw = localStorage.getItem(RING_OPACITY_KEY);
    if (raw == null) return RING_OPACITY_DEFAULT;
    const n = Number(raw);
    if (Number.isFinite(n)) return Math.min(1, Math.max(0, n));
  } catch {
    /* private mode */
  }
  return RING_OPACITY_DEFAULT;
}

let ringOpacityScale = loadRingOpacityScale();
/** Enhanced ambient clock (ms, accumulated while the loop runs; frozen when paused) (#376). */
let ambientT = 0;

function saveRingOpacityScale(scale: number): void {
  ringOpacityScale = Math.min(1, Math.max(0, scale));
  try {
    localStorage.setItem(RING_OPACITY_KEY, String(ringOpacityScale));
  } catch {
    /* ignore */
  }
}

function syncRingOpacityUi(): void {
  const el = document.getElementById("ring-opacity") as HTMLInputElement | null;
  if (el) el.value = String(Math.round(ringOpacityScale * 100));
}

/** Scale a base duration by the current speed preference. */
function animMs(baseMs: number): number {
  const m = ANIM_SPEED_MULT[animSpeed];
  if (m <= 0 || baseMs <= 0) return 0;
  return Math.max(0, Math.round(baseMs * m));
}

/** Escape player-typed names before injecting into rankings HTML. */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const handbook = mountHandbook(
  document.getElementById("handbook-root") as HTMLElement,
);

const dossier = mountDossier(
  document.getElementById("dossier-root") as HTMLElement,
  {
    getState: () => state,
    onSell: (nodeId) => {
      if (!state) return;
      const node = getNode(state.board, nodeId);
      const legal = getLegalActions(state);
      const row = legal.sellClaims.find((c) => c.nodeId === nodeId);
      if (!row) return;
      if (
        !confirm(
          `Sell ${node.name} for ${formatMoney(row.value)}? Any depot on it is scrapped.`,
        )
      ) {
        return;
      }
      void act({ type: "sell", nodeId });
    },
    onAuction: (nodeId, reserve) => {
      if (!state) return;
      const legal = getLegalActions(state);
      const row = legal.sellClaims.find((c) => c.nodeId === nodeId);
      if (!row || !legal.canAuction) return;
      const ask = Number.isFinite(reserve) ? Math.max(row.value, Math.floor(reserve)) : row.value;
      void act({ type: "auction_start", nodeId, reserve: ask });
    },
    onOpenHandbook: (topicId) => handbook.open(topicId),
  },
);

const canvas = document.getElementById("board") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const logEl = document.getElementById("log")!;
const btnCopyLog = document.getElementById("btn-copy-log") as HTMLButtonElement;
const rankingsEl = document.getElementById("rankings")!;
const fleetCard = document.getElementById("fleet-card")!;
const standingsPanel = document.getElementById("standings-panel")!;
const setupBody = document.getElementById("setup-body")!;
const setupToggle = document.getElementById("setup-toggle")!;
const btnQuit = document.getElementById("btn-quit")!;
const animSpeedSelect = document.getElementById(
  "anim-speed",
) as HTMLSelectElement | null;
if (animSpeedSelect) {
  animSpeedSelect.value = animSpeed;
  animSpeedSelect.addEventListener("change", () => {
    const v = animSpeedSelect.value;
    if (isAnimSpeedId(v)) saveAnimSpeed(v);
  });
}

installAudioUnlock();
const soundToggle = document.getElementById(
  "sound-toggle",
) as HTMLButtonElement | null;
function paintSoundToggle(): void {
  if (!soundToggle) return;
  const on = isSoundOn();
  soundToggle.setAttribute("aria-pressed", String(on));
  soundToggle.setAttribute("aria-label", on ? "Sound on" : "Sound off");
  soundToggle.title = on ? "Sound on" : "Sound off";
  soundToggle.classList.toggle("is-off", !on);
  const icon = soundToggle.querySelector(".sound-toggle-icon");
  if (icon) icon.textContent = on ? "🔊" : "🔇";
}
if (soundToggle) {
  paintSoundToggle();
  soundToggle.addEventListener("click", () => {
    unlockAudio();
    setSoundOn(!isSoundOn());
    paintSoundToggle();
    if (isSoundOn()) cue("botJoin", "tap");
  });
}

// Soft tap on primary buttons; skipped where a dedicated sound already plays.
document.addEventListener("click", (ev) => {
  const t = (ev.target as Element | null)?.closest?.("button");
  if (!t || t.id === "sound-toggle" || t.disabled) return;
  if (t.closest("#pipes-grid, #tiles-grid, #botevo-grid, #urp-root")) return;
  if (t.id === "botevo-drop" || t.id === "btn-roll" || t.id === "btn-buy") return;
  if (
    t.classList.contains("primary") ||
    t.classList.contains("lab-launch") ||
    t.classList.contains("handbook-launch")
  ) {
    cue("uiTap", "tap");
  }
});

const gameplayModeSelect = document.getElementById(
  "gameplay-mode",
) as HTMLSelectElement | null;
if (gameplayModeSelect) {
  paintGameplayModeSelect(gameplayModeSelect);
  gameplayModeSelect.addEventListener("change", () => {
    const next = parseStoredMode(gameplayModeSelect.value);
    if (!modeDef(next).shipped) {
      gameplayModeSelect.value = gameplayMode;
      return;
    }
    if (next === gameplayMode) return;
    const live = !!state && state.phase !== "game_over";
    if (live) {
      const ok = window.confirm(
        "Switch gameplay version? This ends the current match.",
      );
      if (!ok) {
        gameplayModeSelect.value = gameplayMode;
        return;
      }
    }
    saveGameplayMode(next);
    state = null;
    visualNode = {};
    setBusy(false);
    hideEndScreen();
    btnQuit.classList.add("hidden");
    setSetupCollapsed(false);
    render();
  });
}

// System ring opacity (Pilot Controls “Rings” slider) — scales #101 band/dash paint
syncRingOpacityUi();
const ringOpacityInput = document.getElementById(
  "ring-opacity",
) as HTMLInputElement | null;
ringOpacityInput?.addEventListener("input", () => {
  const pct = Number(ringOpacityInput.value);
  saveRingOpacityScale(
    Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) / 100 : 1,
  );
  drawBoard();
});

// Expedition length: setup only (locked once a game starts — #87 / #195)
(() => {
  const stored = loadStoredAiDifficulty();
  syncAiDifficultyUi(stored);
  document.querySelectorAll('input[name="ai-difficulty"]').forEach((el) => {
    el.addEventListener("change", () => {
      // Only apply mid-setup; ignore if a charter is already running
      if (state && state.phase !== "game_over") return;
      const v = (el as HTMLInputElement).value;
      const level = normalizeAiDifficulty(v);
      syncAiDifficultyUi(level);
      try {
        localStorage.setItem(AI_DIFF_KEY, level);
      } catch {
        /* ignore */
      }
    });
  });
})();
const duelRoot = document.getElementById("duel-root")!;
const duelMatchup = document.getElementById("duel-matchup")!;
const duelStatus = document.getElementById("duel-status")!;
const duelDice = document.getElementById("duel-dice")!;
const dieL1 = document.getElementById("die-l1")!;
const dieL2 = document.getElementById("die-l2")!;
const dieR1 = document.getElementById("die-r1")!;
const dieR2 = document.getElementById("die-r2")!;
const diceLabelL = document.getElementById("dice-label-l")!;
const diceLabelR = document.getElementById("dice-label-r")!;
const duelActionsLeft = document.getElementById("duel-actions-left")!;
const duelActionsRight = document.getElementById("duel-actions-right")!;
const duelResultEl = document.getElementById("duel-result")!;
const duelResultFooter = document.getElementById("duel-result-footer")!;
const duelResultHeadline = document.getElementById("duel-result-headline")!;
const duelResultPunchy = document.getElementById("duel-result-punchy")!;
const duelResultSummary = document.getElementById("duel-result-summary")!;

function setDuelSideActionsVisible(visible: boolean): void {
  duelActionsLeft.classList.toggle("hidden", !visible);
  duelActionsRight.classList.toggle("hidden", !visible);
}
const bodyTooltip = document.getElementById("body-tooltip")!;
const endRoot = document.getElementById("end-root")!;
const endTitle = document.getElementById("end-title")!;
const endStory = document.getElementById("end-story")!;
const endWinRecord = document.getElementById("end-win-record")!;
const endBooks = document.getElementById("end-books") as HTMLTableElement;
const endRanks = document.getElementById("end-ranks")!;
const labRoot = document.getElementById("lab-root")!;
const labScenariosEl = document.getElementById("lab-scenarios")!;
const labOperatorEl = document.getElementById("lab-operator-scenarios")!;
const labShowExperimentsBtn = document.getElementById(
  "lab-show-experiments",
) as HTMLButtonElement;
const homeRoot = document.getElementById("home-root")!;
const arcadeRoot = document.getElementById("arcade-root")!;
const arcadeScenariosEl = document.getElementById("arcade-scenarios")!;
const doorLabBtn = document.getElementById("door-lab") as HTMLButtonElement;
const doorLabLock = document.getElementById("door-lab-lock")!;
const eacRoot = document.getElementById("eac-root")!;
const urpRoot = document.getElementById("urp-root")!;
const urpSignEl = document.getElementById("urp-sign")!;
const urpShelfEl = document.getElementById("urp-shelf")!;
const urpShelfCardsEl = document.getElementById("urp-shelf-cards")!;
const urpCampaignTotalsEl = document.getElementById("urp-campaign-totals")!;
const urpPlayEl = document.getElementById("urp-play")!;
const urpScenarioTagEl = document.getElementById("urp-scenario-tag")!;
const urpBackShelfBtn = document.getElementById("urp-back-shelf") as HTMLButtonElement;
const urpAreasEl = document.getElementById("urp-areas")!;
const urpPadsEl = document.getElementById("urp-pads")!;
const urpApronEl = document.getElementById("urp-apron") as unknown as SVGSVGElement;
const urpOrbitsEl = document.getElementById("urp-orbits")!;
const urpOrbitBtn = document.getElementById("urp-orbit") as HTMLButtonElement;
const urpHintBtn = document.getElementById("urp-hint") as HTMLButtonElement;
const urpHintPipsEl = document.getElementById("urp-hint-pips")!;
const urpStatusEl = document.getElementById("urp-status")!;
const urpHatchEl = document.querySelector("#urp-root .urp-hatch") as HTMLElement | null;
const urpResultEl = document.getElementById("urp-result")!;
const urpResultHeadlineEl = document.getElementById("urp-result-headline")!;
const urpResultStatsEl = document.getElementById("urp-result-stats")!;
const urpResultScoreEl = document.getElementById("urp-result-score")!;
const urpRetryBtn = document.getElementById("urp-retry") as HTMLButtonElement;
const urpNextBtn = document.getElementById("urp-next") as HTMLButtonElement;
const urpToShelfBtn = document.getElementById("urp-to-shelf") as HTMLButtonElement;
const urpStageLabelEl = document.getElementById("urp-stage-label")!;
const urpScoreLabelEl = document.getElementById("urp-score-label")!;
const urpRuleLabelEl = document.getElementById("urp-rule-label")!;
const urpShipLabelEl = document.getElementById("urp-ship-label")!;
const urpClRowEl = document.getElementById("urp-cl-row")!;
const urpBarLabelEl = document.getElementById("urp-bar-label")!;
const urpBarFillEl = document.getElementById("urp-bar-fill")!;
const urpTimerTrackEl = document.getElementById("urp-timer-track")!;
const urpTimerFillEl = document.getElementById("urp-timer-fill")!;
const urpPauseBtn = document.getElementById("urp-pause") as HTMLButtonElement;
const urpPausedEl = document.getElementById("urp-paused")!;
const urpPromoteEl = document.getElementById("urp-promote")!;
const urpPromoteTitleEl = document.getElementById("urp-promote-title")!;
const urpPromoteSubEl = document.getElementById("urp-promote-sub")!;
const urpPromoteBtnEl = document.getElementById("urp-promote-btn") as HTMLButtonElement;
const eacRoundEl = document.getElementById("eac-round")!;
const eacAttemptsEl = document.getElementById("eac-attempts")!;
const eacPlayEl = document.getElementById("eac-play")!;
const eacEndEl = document.getElementById("eac-end")!;
const eacEndTitle = document.getElementById("eac-end-title")!;
const eacEndBlurb = document.getElementById("eac-end-blurb")!;
const eacLeftBtn = document.getElementById("eac-left") as HTMLButtonElement;
const eacRightBtn = document.getElementById("eac-right") as HTMLButtonElement;
const eacLeftGlyph = document.getElementById("eac-left-glyph")!;
const eacRightGlyph = document.getElementById("eac-right-glyph")!;
const eacLeftWest = document.getElementById("eac-left-west")!;
const eacRightWest = document.getElementById("eac-right-west")!;
const eacHintBtn = document.getElementById("eac-hint") as HTMLButtonElement;
const eacResetBtn = document.getElementById("eac-reset") as HTMLButtonElement;
const eacRecapEl = document.getElementById("eac-recap")!;
const botEvoRoot = document.getElementById("botevo-root")!;
const botEvoGridEl = document.getElementById("botevo-grid")!;
const botEvoQueueEl = document.getElementById("botevo-queue")!;
const botEvoStatusEl = document.getElementById("botevo-status")!;
const botEvoScoreEl = document.getElementById("botevo-score")!;
const botEvoBarEl = document.getElementById("botevo-bar")!;
const botEvoSaveTrackEl = document.getElementById("botevo-save-track")!;
const botEvoFxEl = document.getElementById("botevo-fx")!;
const botEvoPlayEl = document.getElementById("botevo-play")!;
const botEvoEndEl = document.getElementById("botevo-end")!;
const botEvoEndTitle = document.getElementById("botevo-end-title")!;
const botEvoDropBtn = document.getElementById("botevo-drop") as HTMLButtonElement;
const botEvoPauseBtn = document.getElementById("botevo-pause") as HTMLButtonElement;
const botEvoPausedEl = document.getElementById("botevo-paused")!;
const botEvoIntroEl = document.getElementById("botevo-intro")!;
const botEvoTableEl = document.getElementById("botevo-table")!;
const botEvoBeginBtn = document.getElementById("botevo-begin") as HTMLButtonElement;
const botEvoResumeEl = document.getElementById("botevo-resume")!;
const botEvoResumeLineEl = document.getElementById("botevo-resume-line")!;
const botEvoKeepBtn = document.getElementById("botevo-keep") as HTMLButtonElement;
const botEvoStartOverBtn = document.getElementById("botevo-start-over") as HTMLButtonElement;
const botEvoCardTitleEl = document.getElementById("botevo-card-title")!;
const botEvoCardBodyEl = document.getElementById("botevo-card-body")!;
const botEvoCardVisualEl = document.getElementById("botevo-card-visual")!;
const botEvoHintEl = document.getElementById("botevo-hint")!;
const pipesRoot = document.getElementById("pipes-root")!;
const pipesGridEl = document.getElementById("pipes-grid")!;
const pipesStatusEl = document.getElementById("pipes-status")!;
const pipesRotatesEl = document.getElementById("pipes-rotates")!;
const pipesEndEl = document.getElementById("pipes-end")!;
const pipesEndBlurb = document.getElementById("pipes-end-blurb")!;
const tilesRoot = document.getElementById("tiles-root")!;
const tilesGridEl = document.getElementById("tiles-grid")!;
const tilesPlayEl = document.getElementById("tiles-play")!;
const tilesHintEl = document.getElementById("tiles-hint")!;
const tilesNextBtn = document.getElementById("tiles-next")!;
const tilesStatusEl = document.getElementById("tiles-status")!;
const tilesMovesEl = document.getElementById("tiles-moves")!;
const tilesEndEl = document.getElementById("tiles-end")!;
const tilesEndBlurb = document.getElementById("tiles-end-blurb")!;
const deseretRoot = document.getElementById("deseret-root")!;
const deseretGlyphEl = document.getElementById("deseret-glyph")!;
const deseretChoicesEl = document.getElementById("deseret-choices")!;
const deseretStatusEl = document.getElementById("deseret-status")!;
const deseretScoreEl = document.getElementById("deseret-score")!;
const deseretPlayEl = document.getElementById("deseret-play")!;
const deseretPreviewEl = document.getElementById("deseret-preview")!;
const deseretCountdownEl = document.getElementById("deseret-countdown")!;
const deseretChartEl = document.getElementById("deseret-chart")!;
const deseretEndEl = document.getElementById("deseret-end")!;
const deseretEndTitle = document.getElementById("deseret-end-title")!;
const deseretEndBlurb = document.getElementById("deseret-end-blurb")!;
const eacPlaceHintEl = document.getElementById("eac-place-hint");

const btnNew = document.getElementById("btn-new") as HTMLButtonElement;
const btnSelf = document.getElementById("btn-selfplay") as HTMLButtonElement;
const btnRefuel = document.getElementById("btn-refuel") as HTMLButtonElement;
const btnRoll = document.getElementById("btn-roll") as HTMLButtonElement;
const btnBuy = document.getElementById("btn-buy") as HTMLButtonElement;
const btnSell = document.getElementById("btn-sell") as HTMLButtonElement;
const btnStation = document.getElementById("btn-station") as HTMLButtonElement;
const btnEnd = document.getElementById("btn-end") as HTMLButtonElement;
const telemetryEl = document.getElementById("telemetry")!;
const breakRow = document.getElementById("break-row")!;
const breakCountEl = document.getElementById("break-count")!;
const breakCostEl = document.getElementById("break-cost")!;
const btnDoublesFlip = document.getElementById("btn-doubles-flip") as HTMLButtonElement;
const btnBreakMinus = document.getElementById(
  "btn-break-minus",
) as HTMLButtonElement;
const btnBreakPlus = document.getElementById(
  "btn-break-plus",
) as HTMLButtonElement;
const dirRow = document.getElementById("dir-row")!;
const dirHint = document.getElementById("dir-hint")!;
const btnDirFwd = document.getElementById("btn-dir-fwd") as HTMLButtonElement;
const btnDirBack = document.getElementById("btn-dir-back") as HTMLButtonElement;
const playerCountInput = document.getElementById(
  "player-count",
) as HTMLInputElement;
const pilotCountChips = document.getElementById("pilot-count-chips");

function syncPilotCountChips(): void {
  const n = String(
    Math.min(6, Math.max(2, Number(playerCountInput.value) || 4)),
  );
  if (playerCountInput.value !== n) playerCountInput.value = n;
  pilotCountChips?.querySelectorAll("[data-players]").forEach((el) => {
    const on = el.getAttribute("data-players") === n;
    el.classList.toggle("selected", on);
    el.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

pilotCountChips?.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest("[data-players]");
  if (!(btn instanceof HTMLElement)) return;
  playerCountInput.value = btn.getAttribute("data-players") ?? "4";
  syncPilotCountChips();
});
playerCountInput.addEventListener("change", syncPilotCountChips);
syncPilotCountChips();
const includeHuman = document.getElementById(
  "include-human",
) as HTMLInputElement;
const pilotNameInput = document.getElementById(
  "pilot-name",
) as HTMLInputElement;
const pilotNameLabel = document.getElementById("pilot-name-label");

const PILOT_NAME_KEY = "heliopoly.pilotName";

function loadStoredPilotName(): void {
  try {
    const saved = localStorage.getItem(PILOT_NAME_KEY);
    // Pre-0.0.8 default was "Captain" — migrate empty default to Venture
    if (saved && /^captain$/i.test(saved.trim())) {
      localStorage.removeItem(PILOT_NAME_KEY);
      pilotNameInput.value = "";
      pilotNameInput.placeholder = "Comet";
      return;
    }
    if (saved) pilotNameInput.value = saved;
  } catch {
    /* private mode */
  }
}

function selectedHumanName(): string {
  const name = sanitizePilotName(pilotNameInput.value, "Venture");
  try {
    localStorage.setItem(PILOT_NAME_KEY, name);
  } catch {
    /* ignore */
  }
  return name;
}

function syncPilotNameField(): void {
  const on = includeHuman.checked;
  if (pilotNameLabel) pilotNameLabel.classList.toggle("hidden", !on);
  pilotNameInput.disabled = !on;
}

loadStoredPilotName();
syncPilotNameField();
includeHuman.addEventListener("change", () => syncPilotNameField());

function sleep(ms: number): Promise<void> {
  const t = animMs(ms);
  if (t <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, t));
}

function selectedPropellant(): PropellantId {
  const el = document.querySelector(
    'input[name="propellant"]:checked',
  ) as HTMLInputElement | null;
  return el?.value === "hydrogen" ? "hydrogen" : "methane";
}

const AI_DIFF_KEY = "heliopoly-ai-difficulty";

function selectedAiDifficulty(): AiDifficulty {
  const el = document.querySelector(
    'input[name="ai-difficulty"]:checked',
  ) as HTMLInputElement | null;
  return normalizeAiDifficulty(el?.value);
}

/** Sync setup radios only — difficulty is fixed for the duration of a charter (#87). */
function syncAiDifficultyUi(level: AiDifficulty): void {
  const radio = document.querySelector(
    `input[name="ai-difficulty"][value="${level}"]`,
  ) as HTMLInputElement | null;
  if (radio) radio.checked = true;
  try {
    localStorage.setItem(AI_DIFF_KEY, level);
  } catch {
    /* ignore */
  }
}

function loadStoredAiDifficulty(): AiDifficulty {
  try {
    return normalizeAiDifficulty(localStorage.getItem(AI_DIFF_KEY));
  } catch {
    return "normal";
  }
}

/** Disable setup AI radios while a game is in progress. */
function setAiDifficultyLocked(locked: boolean): void {
  document.querySelectorAll('input[name="ai-difficulty"]').forEach((el) => {
    (el as HTMLInputElement).disabled = locked;
  });
}

const announceRoot = document.getElementById("announce-root")!;
const announceCard = document.getElementById("announce-card")!;
const announceKicker = document.getElementById("announce-kicker")!;
const announceTitle = document.getElementById("announce-title")!;
const announceBody = document.getElementById("announce-body")!;
let announceWaiters: Array<() => void> = [];

/** Chance-card clerk pose (#113). 2:1 banners — heads and props in frame. */
function announceArtFor(a: { kind: string; title: string }): string {
  const t = a.title.toLowerCase();
  if (a.kind === "gusher" || t.includes("struck") || t.includes("ice"))
    return "/handbook/cards/banners/clerk-gusher.jpg";
  if (a.kind === "leak" || t.includes("leak"))
    return "/handbook/cards/banners/clerk-leak.jpg";
  if (a.kind === "out") return "/handbook/cards/banners/clerk-out.jpg";
  if (t.includes("tesla") || t.includes("roadster"))
    return "/handbook/cards/banners/clerk-tesla.jpg";
  if (t.includes("monolith")) return "/handbook/cards/banners/clerk-monolith.jpg";
  if (t.includes("dividend")) return "/handbook/cards/banners/clerk-dividend.jpg";
  if (t.includes("kostka")) return "/handbook/cards/banners/clerk-kostka.jpg";
  if (t.includes("microphone") || t.includes("disney"))
    return "/handbook/cards/banners/clerk-hotmic.jpg";
  if (t.includes("tuesday")) return "/handbook/cards/banners/clerk-tuesday.jpg";
  if (t.includes("error 47") || t.includes("not an object"))
    return "/handbook/cards/banners/clerk-error47.jpg";
  return "/handbook/cards/banners/clerk-canonical.jpg";
}

function showAnnouncement(s: GameState): boolean {
  const a = s.pendingAnnouncement;
  if (!a) return false;
  announceRoot.classList.remove("hidden");
  announceCard.classList.remove(
    "kind-gusher",
    "kind-leak",
    "kind-info",
    "kind-out",
  );
  announceCard.classList.add(`kind-${a.kind}`);
  announceKicker.textContent =
    a.kind === "gusher"
      ? "Resource strike"
      : a.kind === "leak"
        ? "Propellant failure"
        : a.kind === "out"
          ? "Elimination"
          : a.title === "Won" ||
              a.title === "Outbid" ||
              a.title === "Claim sold" ||
              a.title === "Auction withdrawn"
            ? "Claim auction"
            : "Ledger event";
  announceTitle.textContent = a.title;
  announceBody.textContent = a.body;
  // Enhanced (#379): frame the affected rocket behind the card.
  if (enhancedBoard.enabled()) {
    const cur = currentPlayer(s);
    frameEvent("ledger", [shipNodeId(cur.id, cur.position)], false);
  }
  const art = document.getElementById("announce-art");
  if (art) {
    art.hidden = false;
    art.style.backgroundImage = `url("${announceArtFor(a)}")`;
  }
  return true;
}

function hideAnnouncement(): void {
  announceRoot.classList.add("hidden");
  endEventFx(); // ease back to overview before the result reactions play (#379)
  if (state?.pendingAnnouncement) {
    state = { ...state, pendingAnnouncement: null };
  }
  const w = announceWaiters;
  announceWaiters = [];
  for (const fn of w) fn();
}

function waitForAnnouncementDismiss(): Promise<void> {
  if (announceRoot.classList.contains("hidden")) return Promise.resolve();
  return new Promise((resolve) => {
    announceWaiters.push(resolve);
  });
}

function tableIsAllAi(s: GameState): boolean {
  return s.players.every((p) => p.agent === "ai");
}

async function presentAnnouncementIfAny(s: GameState): Promise<GameState> {
  if (!s.pendingAnnouncement) return s;
  state = s;
  render();
  if (showAnnouncement(s)) {
    if (tableIsAllAi(s)) {
      await sleep(700);
      hideAnnouncement();
    } else {
      await waitForAnnouncementDismiss();
    }
  }
  flushArrivalFx(); // card gone: now the player can see the chips (#374)
  return state ?? s;
}

const auctionRoot = document.getElementById("auction-root")!;
const auctionTitle = document.getElementById("auction-title")!;
const auctionBody = document.getElementById("auction-body")!;
const auctionAmount = document.getElementById(
  "auction-amount",
) as HTMLInputElement;
const auctionBidBtn = document.getElementById("auction-bid") as HTMLButtonElement;
const auctionPassBtn = document.getElementById(
  "auction-pass",
) as HTMLButtonElement;

function paintAuctionPrompt(): void {
  if (!state || !humanAuctionNeedsInput(state) || !state.pendingAuction) {
    auctionRoot.classList.add("hidden");
    if (eventFramed === "auction") endEventFx();
    return;
  }
  const a = state.pendingAuction;
  const node = getNode(state.board, a.nodeId);
  const seller = state.players.find((p) => p.id === a.sellerId);
  const human = state.players.find((p) => p.agent === "human" && !p.eliminated);
  auctionTitle.textContent = node.name;
  auctionBody.textContent = `${seller ? rocketTitle(seller) : "Another rocket"} is selling ${node.name}. The lowest bid that counts is ${formatMoney(a.reserve)}. You have ${formatMoney(human?.cash ?? 0)}.`;
  auctionAmount.min = String(a.reserve);
  auctionAmount.max = String(human?.cash ?? 0);
  if (!auctionAmount.value) auctionAmount.value = String(a.reserve);
  const cash = human?.cash ?? 0;
  const cur = Number(auctionAmount.value);
  if (!auctionAmount.value || Number.isNaN(cur) || cur < a.reserve) {
    auctionAmount.value = String(a.reserve);
  }
  const v = Number(auctionAmount.value);
  auctionBidBtn.disabled = cash < a.reserve || v < a.reserve || v > cash;
  auctionRoot.classList.remove("hidden");
}

auctionPassBtn?.addEventListener("click", () => {
  void act({ type: "auction_bid", amount: 0 });
});
auctionBidBtn?.addEventListener("click", () => {
  void act({ type: "auction_bid", amount: Number(auctionAmount.value) || 0 });
});
auctionAmount?.addEventListener("input", () => paintAuctionPrompt());

/**
 * Shared fleet card: standings XOR new-game setup (same sidebar slot).
 * @param showStandings true = charter standings; false = new game form
 */
function setSetupCollapsed(showStandings: boolean): void {
  fleetCard.classList.toggle("mode-standings", showStandings);
  fleetCard.classList.toggle("mode-setup", !showStandings);
  standingsPanel.hidden = !showStandings;
  setupBody.hidden = showStandings;

  // Difficulty locked once a charter exists (even mid New game UI) until Return/end
  setAiDifficultyLocked(!!state && state.phase !== "game_over");
  const inGame = !!state;
  if (showStandings) {
    setupToggle.classList.remove("hidden");
    setupToggle.textContent = "New game";
    setupToggle.title = "New game setup";
    setupToggle.setAttribute("aria-label", "Open new game setup");
    setupToggle.setAttribute("aria-expanded", "false");
  } else if (inGame) {
    // Mid-game setup: allow return to standings without launching
    setupToggle.classList.remove("hidden");
    setupToggle.textContent = "Standings";
    setupToggle.title = "Back to the ledger";
    setupToggle.setAttribute("aria-label", "Back to the ledger");
    setupToggle.setAttribute("aria-expanded", "true");
  } else {
    // Pre-launch: setup is the only content; hide header control
    setupToggle.classList.add("hidden");
    setupToggle.setAttribute("aria-expanded", "true");
  }
}

function setBusy(busy: boolean): void {
  animating = busy;
  if (!busy) renderSide();
}

/** Enhanced duel clash (#379): loser drawn on the duel space until the shove lands. Visual only. */
let shoveHold: Record<string, string> = {};

function shipNodeId(playerId: string, logicalPos: string): string {
  return visualNode[playerId] ?? shoveHold[playerId] ?? logicalPos;
}

async function animatePath(
  playerId: string,
  frames: { nodeId: string; passThrough: boolean }[],
  ai: boolean,
  route?: { stops: string[]; breakIndex: number; color: string },
): Promise<void> {
  if (frames.length === 0) return;
  if (enhancedBoard.enabled() && lastLanes) {
    await animatePathEnhanced(playerId, frames, ai, route);
    return;
  }
  const stopMs = ai ? DWELL_AI_STOP_MS : DWELL_STOP_MS;
  const passMs = ai ? DWELL_AI_PASS_MS : DWELL_PASS_MS;
  for (const frame of frames) {
    visualNode[playerId] = frame.nodeId;
    cue("hop", "hop");
    drawBoard();
    runCameraBeat("hop", !ai, frame.nodeId);
    await sleep(frame.passThrough ? passMs : stopMs);
  }
  const landing = runCameraBeat("landing", !ai, frames[frames.length - 1]!.nodeId);
  if (landing && landing.holdMs > 0) {
    await new Promise<void>((r) => setTimeout(r, landing.holdMs));
  }
  if (landing?.follow) runCameraBeat("overview", !ai);
  delete visualNode[playerId];
}

/** Enhanced (#373): arc hops along drawn lanes, ripples, route-stop lights. */
async function animatePathEnhanced(
  playerId: string,
  frames: { nodeId: string; passThrough: boolean }[],
  ai: boolean,
  route?: { stops: string[]; breakIndex: number; color: string },
): Promise<void> {
  const lanes = lastLanes!;
  const startId = shipNodeId(playerId, currentPlayerPos(playerId));
  const pos = (id: string): Pt => {
    const n = lanes.board.nodes[id]!;
    return lanes.project(n.x, n.y);
  };
  const lanePoly = (a: string, b: string): Pt[] => {
    const A = pos(a);
    const B = pos(b);
    const fwd = lanes.edgeIndexByKey.get(`${a}->${b}`);
    if (fwd !== undefined) return sampleLaneCurve(A, B, lanes.sun, fwd);
    const back = lanes.edgeIndexByKey.get(`${b}->${a}`);
    if (back !== undefined) return sampleLaneCurve(B, A, lanes.sun, back).reverse();
    return [A, B];
  };
  await runArcHops({
    playerId,
    startNodeId: startId,
    frames,
    ai,
    animMs,
    reducedMotion: prefersReducedMotion(),
    fx: hopFx,
    lanePoly,
    slot: { x: 18, y: 0 },
    route: route
      ? {
          stops: route.stops.map(pos),
          breakIndex: route.breakIndex,
          litCount: 0,
          color: route.color,
        }
      : null,
    setVisual: (id) => {
      visualNode[playerId] = id;
    },
    onStep: (id) => {
      cue("hop", "hop");
      runCameraBeat("hop", !ai, id);
    },
    redraw: drawBoard,
  });
  const landing = runCameraBeat("landing", !ai, frames[frames.length - 1]!.nodeId);
  if (landing && landing.holdMs > 0) {
    await new Promise<void>((r) => setTimeout(r, landing.holdMs));
  }
  if (landing?.follow) runCameraBeat("overview", !ai);
  delete visualNode[playerId];
  drawBoard();
}

function currentPlayerPos(playerId: string): string {
  return state?.players.find((p) => p.id === playerId)?.position ?? "";
}

// —— Enhanced Board camera choreography (#372). No-ops when Enhanced is off. ——
function runCameraBeat(
  beat: Beat,
  activePlayerIsHuman: boolean,
  focusNodeId?: string,
  routePoints?: { x: number; y: number }[],
) {
  if (!enhancedBoard.enabled()) return null;
  let focus: { x: number; y: number } | undefined;
  const n = focusNodeId ? lastProject?.board.nodes[focusNodeId] : undefined;
  if (n && lastProject) focus = lastProject.project(n.x, n.y);
  const rect = canvas.getBoundingClientRect();
  const plan = planBeat({
    beat,
    activePlayerIsHuman,
    speed: animSpeed,
    viewport: {
      w: canvas.width,
      h: canvas.height,
      screenW: rect.width || window.innerWidth,
      screenH: window.innerHeight,
    },
    manualPaused: enhancedBoard.manualPaused(),
    animMs,
    focus,
    routePoints,
  });
  if (plan.target) {
    enhancedBoard.moveCamera(plan.target, plan.durationMs);
    if (activePlayerIsHuman && plan.durationMs > 0) journeyCue("whoosh"); // #376
  }
  return plan;
}

// —— Enhanced ledger / auction / duel framing (#379). Thin: planning is pure. ——
let eventFramed: FrameKind | null = null;
let clashTimers: number[] = [];
let clashEl: HTMLElement | null = null;
const stageEl = () => document.getElementById("board-stage") as HTMLElement;

function beatViewportNow() {
  const rect = canvas.getBoundingClientRect();
  return {
    w: canvas.width,
    h: canvas.height,
    screenW: rect.width || window.innerWidth,
    screenH: window.innerHeight,
  };
}

function duelNodeIds(s: GameState, d: NonNullable<GameState["pendingDuel"]>): string[] {
  const c = s.players.find((p) => p.id === d.challengerId);
  const def = s.players.find((p) => p.id === d.defenderId);
  const ids = [d.nodeId];
  if (c) ids.push(shipNodeId(c.id, c.position));
  if (def) ids.push(shipNodeId(def.id, def.position));
  return [...new Set(ids)];
}

/** Glide to the affected body / rockets. No-op in Classic. */
function frameEvent(kind: FrameKind, nodeIds: string[], humanDecision: boolean): void {
  if (!enhancedBoard.enabled() || !lastProject || !state) return;
  const points = nodeIds
    .map((id) => lastProject!.board.nodes[id])
    .filter((n): n is NonNullable<typeof n> => !!n)
    .map((n) => lastProject!.project(n.x, n.y));
  const plan = planEventFrame({
    kind,
    points,
    activePlayerIsHuman: currentPlayer(state).agent === "human",
    humanDecision,
    speed: animSpeed,
    viewport: beatViewportNow(),
    reducedMotion: prefersReducedMotion(),
    manualPaused: enhancedBoard.manualPaused(),
    animMs,
  });
  if (!plan.target) return;
  enhancedBoard.moveCamera(plan.target, plan.durationMs);
  eventFramed = kind;
}

/** Drop clash overlay, shake and the held loser position. Camera untouched. */
function cancelClashFx(): void {
  for (const t of clashTimers) window.clearTimeout(t);
  clashTimers = [];
  clashEl?.remove();
  clashEl = null;
  stageEl().classList.remove("clash-shake");
  if (Object.keys(shoveHold).length) {
    shoveHold = {};
    drawBoard();
  }
}

/** Card dismissed / New Game: clear clash state; ease back to overview if we framed. */
function endEventFx(): void {
  cancelClashFx();
  if (!eventFramed) return;
  eventFramed = null;
  if (!enhancedBoard.enabled()) return;
  const plan = planRelease(beatViewportNow(), animMs, prefersReducedMotion());
  if (plan.target) enhancedBoard.moveCamera(plan.target, plan.durationMs);
}

/** Duel result: frame both rockets (+ duel space), hold the loser on it until the clash. */
function beginDuelClash(before: GameState, after: GameState): (() => void) | null {
  const r = after.lastDuelResult;
  if (!enhancedBoard.enabled() || !r) return null;
  const c = after.players.find((p) => p.name === r.challengerName);
  const d = after.players.find((p) => p.name === r.defenderName);
  const loser = r.loserName ? after.players.find((p) => p.name === r.loserName) : undefined;
  if (!c || !d || !lastProject) return null;
  const duelNode =
    before.pendingDuel?.nodeId ??
    Object.values(after.board.nodes).find((n) => n.name === r.nodeName)?.id ??
    null;
  const ids = [duelNode, c.position, d.position].filter((x): x is string => !!x);
  frameEvent("duel", [...new Set(ids)], false);
  const clash = planClash(animMs, prefersReducedMotion(), animSpeed === "instant");
  const from = loser && clash.shove ? shoveFromNode(duelNode, loser.position) : null;
  if (loser && from) {
    shoveHold[loser.id] = from;
    drawBoard();
  }
  return () => {
    if (!clash.flash || !enhancedBoard.enabled()) return;
    const at = stagePointOf(duelNode ?? c.position);
    if (at) {
      const el = document.createElement("div");
      el.className = "duel-clash";
      el.style.left = `${at.x}px`;
      el.style.top = `${at.y}px`;
      el.style.setProperty("--clash-ms", `${clash.flashMs}ms`);
      stageEl().appendChild(el);
      clashEl = el;
    }
    if (clash.shake) {
      stageEl().style.setProperty("--shake-ms", `${clash.shakeMs}ms`);
      stageEl().classList.add("clash-shake");
    }
    // The shove lands as the flash peaks; final spot comes from game state.
    clashTimers.push(
      window.setTimeout(() => {
        if (loser && shoveHold[loser.id]) {
          delete shoveHold[loser.id];
          drawBoard();
        }
      }, Math.round(clash.flashMs * 0.35)),
      window.setTimeout(() => {
        clashEl?.remove();
        clashEl = null;
        stageEl().classList.remove("clash-shake");
      }, Math.max(clash.flashMs, clash.shakeMs)),
    );
  };
}

let camTurnKey = -1;
let camDecisionKey = "";
/** Called after each render: turn-start reset, route framing, overview before decisions. */
function syncCameraBeats(): void {
  if (!enhancedBoard.enabled() || !state || animating) return;
  if (state.gameTurn !== camTurnKey) {
    camTurnKey = state.gameTurn;
    enhancedBoard.turnStart();
  }
  const p = currentPlayer(state);
  const human = p.agent === "human";
  let key = "";
  let beat: Beat = "decision";
  let pts: { x: number; y: number }[] | undefined;
  let frame: FrameKind | null = null;
  if (human && humanRoutePreviewReady() && lastRoutePreview) {
    key = `route:${state.gameTurn}:${state.lastRoll?.total}`;
    beat = "route";
    pts = [
      lastRoutePreview.poly[0],
      ...lastRoutePreview.stops,
    ].filter((q): q is { x: number; y: number } => !!q);
  } else if (human && state.phase === "await_post_land") {
    key = `buy:${state.gameTurn}`;
  } else if (humanDuelNeedsInput(state)) {
    frame = "duel";
    key = `duel:${state.gameTurn}:${state.pendingDuel?.challengerStance}:${state.pendingDuel?.defenderStance}`;
  } else if (!auctionRoot.classList.contains("hidden")) {
    frame = "auction";
    key = `auction:${state.gameTurn}`;
  }
  if (key === camDecisionKey) return;
  camDecisionKey = key;
  if (key && frame === "duel" && state.pendingDuel) {
    // #379: frame both rockets; the human must choose, so settle once (#372).
    frameEvent("duel", duelNodeIds(state, state.pendingDuel), true);
  } else if (key && frame === "auction" && state.pendingAuction) {
    frameEvent("auction", [state.pendingAuction.nodeId], true);
  } else if (key) runCameraBeat(beat, human, undefined, pts);
}

function humanDuelNeedsInput(s: GameState): boolean {
  const d = s.pendingDuel;
  if (!d || s.phase !== "await_duel") return false;
  const c = s.players.find((p) => p.id === d.challengerId)!;
  const def = s.players.find((p) => p.id === d.defenderId)!;
  if (c.agent === "human") {
    if (d.challengerStance === null) return true;
    if (
      d.challengerStance &&
      d.defenderStance &&
      d.challengerRoll === null
    )
      return true;
  }
  if (def.agent === "human") {
    if (d.defenderStance === null) return true;
    if (
      d.challengerStance &&
      d.defenderStance &&
      d.defenderRoll === null
    )
      return true;
  }
  return false;
}

/** Classic die face: which of 9 grid cells (0–8, row-major) get a pip. */
const DIE_PIP_CELLS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function setDie(el: HTMLElement, value: number | string, rolling = false): void {
  el.classList.toggle("rolling", rolling);
  const n =
    typeof value === "number"
      ? value
      : value === "?" || value === ""
        ? 0
        : Number.parseInt(String(value), 10);
  if (!Number.isFinite(n) || n < 1 || n > 6) {
    el.dataset.face = "";
    el.setAttribute("aria-label", "Die face unknown");
    el.innerHTML = `<span class="die-unknown" aria-hidden="true">?</span>`;
    return;
  }
  el.dataset.face = String(n);
  el.setAttribute("aria-label", `Die showing ${n}`);
  const on = new Set(DIE_PIP_CELLS[n] ?? []);
  el.innerHTML = Array.from({ length: 9 }, (_, i) =>
    `<span class="pip${on.has(i) ? " on" : ""}" aria-hidden="true"></span>`,
  ).join("");
}

async function animateDicePair(
  d1El: HTMLElement,
  d2El: HTMLElement,
  final: { d1: number; d2: number },
  /** Enhanced travel dice (#378): abort the tumble early / skip the cue. */
  opts?: { shouldStop?: () => boolean; silent?: boolean },
): Promise<void> {
  if (!opts?.silent) cue("diceRoll", "tap");
  if (animSpeed === "instant") {
    setDie(d1El, final.d1, false);
    setDie(d2El, final.d2, false);
    return;
  }
  const frames = animSpeed === "fast" ? 6 : DICE_FRAMES;
  for (let i = 0; i < frames; i++) {
    if (opts?.shouldStop?.()) return;
    setDie(d1El, 1 + Math.floor(Math.random() * 6), true);
    setDie(d2El, 1 + Math.floor(Math.random() * 6), true);
    await sleep(DICE_FRAME_MS);
  }
  setDie(d1El, final.d1, false);
  setDie(d2El, final.d2, false);
}

type DuelSeat = "challenger" | "defender";
type VisualSide = "left" | "right";

/** Left = non-human when human is in the duel; right = human (#57). */
function duelVisualMap(
  s: GameState,
  challengerId: string,
  defenderId: string,
): { left: DuelSeat; right: DuelSeat } {
  const c = s.players.find((p) => p.id === challengerId);
  const d = s.players.find((p) => p.id === defenderId);
  if (c?.agent === "human") return { left: "defender", right: "challenger" };
  if (d?.agent === "human") return { left: "challenger", right: "defender" };
  return { left: "challenger", right: "defender" };
}

function duelVisualMapByNames(
  s: GameState,
  challengerName: string,
  defenderName: string,
): { left: DuelSeat; right: DuelSeat } {
  const c = s.players.find((p) => p.name === challengerName);
  const d = s.players.find((p) => p.name === defenderName);
  return duelVisualMap(
    s,
    c?.id ?? "",
    d?.id ?? "",
  );
}

function diceElsForSeat(
  map: { left: DuelSeat; right: DuelSeat },
  seat: DuelSeat,
): [HTMLElement, HTMLElement] {
  const side: VisualSide = map.left === seat ? "left" : "right";
  return side === "left" ? [dieL1, dieL2] : [dieR1, dieR2];
}

function shipTitle(s: GameState, name: string | null | undefined): string {
  if (!name) return "";
  const p = s.players.find((x) => x.name === name);
  return p ? rocketTitle(p) : name;
}

function applyDuelShipNames(
  s: GameState,
  challengerName: string,
  defenderName: string,
  nodeName: string,
  challengerId?: string,
  defenderId?: string,
): void {
  const cTitle = shipTitle(s, challengerName);
  const dTitle = shipTitle(s, defenderName);
  duelMatchup.textContent = `${cTitle} vs ${dTitle} · ${nodeName}`;
  const map =
    challengerId && defenderId
      ? duelVisualMap(s, challengerId, defenderId)
      : duelVisualMapByNames(s, challengerName, defenderName);
  const nameFor = (seat: DuelSeat) =>
    seat === "challenger" ? cTitle : dTitle;
  diceLabelL.textContent = nameFor(map.left);
  diceLabelR.textContent = nameFor(map.right);
}

function showDuelResultFooter(s: GameState): void {
  const r = s.lastDuelResult;
  if (!r) return;
  syncDuelWords();
  duelRoot.classList.remove("hidden");
  duelRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  setDuelSideActionsVisible(false);
  duelResultFooter.classList.remove("hidden");
  duelResultFooter.classList.toggle("is-tie", r.outcome === "tie");
  applyDuelShipNames(s, r.challengerName, r.defenderName, r.nodeName);
  duelResultHeadline.textContent =
    r.outcome === "tie"
      ? DUEL_TIE_HEADLINE
      : winsHeadline(shipTitle(s, r.winnerName) || "Winner");
  const humanName = s.players.find((p) => p.agent === "human")?.name ?? null;
  const humanInDuel =
    humanName !== null &&
    (humanName === r.challengerName || humanName === r.defenderName);
  const humanWon = humanName !== null && humanName === r.winnerName;
  duelResultPunchy.textContent = duelPunchLine(
    r.outcome,
    humanWon,
    humanInDuel,
  );
  duelResultSummary.textContent = [
    `${shipTitle(s, r.challengerName)} [${r.challengerStance.toUpperCase()}] ${r.challengerRoll.total} · ${shipTitle(s, r.defenderName)} [${r.defenderStance.toUpperCase()}] ${r.defenderRoll.total}`,
    r.summary,
  ].join("\n");
  // Host flag for waitForDuelResultDismiss
  duelResultEl.classList.remove("hidden");
}

function hideDuelResultSplash(): void {
  endEventFx(); // clash + camera cleanup, board back to overview (#379)
  duelResultFooter.classList.add("hidden");
  setDuelSideActionsVisible(true);
  duelResultEl.classList.add("hidden");
  duelRoot.classList.add("hidden");
  duelRoot.setAttribute("aria-hidden", "true");
  document.body.classList.remove("handbook-open");
  if (state?.lastDuelResult) {
    state = { ...state, lastDuelResult: null };
  }
  const waiters = duelResultWaiters;
  duelResultWaiters = [];
  for (const w of waiters) w();
}

/** True while result footer is up (phase may already be await_post_land). */
function duelCeremonyOpen(): boolean {
  return (
    !!state?.lastDuelResult && !duelResultEl.classList.contains("hidden")
  );
}

function syncDuelSideControls(
  s: GameState,
  d: NonNullable<GameState["pendingDuel"]>,
  map: { left: DuelSeat; right: DuelSeat },
): void {
  const c = s.players.find((p) => p.id === d.challengerId)!;
  const def = s.players.find((p) => p.id === d.defenderId)!;
  const bothRolled = !!(d.challengerRoll && d.defenderRoll);

  for (const visual of ["left", "right"] as VisualSide[]) {
    const seat = visual === "left" ? map.left : map.right;
    const pilot = seat === "challenger" ? c : def;
    const stance =
      seat === "challenger" ? d.challengerStance : d.defenderStance;
    const roll =
      seat === "challenger" ? d.challengerRoll : d.defenderRoll;
    const isHuman = pilot.agent === "human";
    const needStance = isHuman && stance === null && !animating;
    const needRoll =
      isHuman &&
      !animating &&
      d.challengerStance !== null &&
      d.defenderStance !== null &&
      roll === null;

    for (const btn of duelRoot.querySelectorAll<HTMLButtonElement>(
      `button[data-visual="${visual}"][data-stance]`,
    )) {
      const btnStance = btn.dataset.stance as "low" | "high";
      // Only the human side may pick; AI side stays disabled
      btn.disabled = !needStance;
      const showPick =
        (isHuman && stance === btnStance) ||
        (bothRolled && stance === btnStance);
      btn.classList.toggle("selected", !!showPick);
    }

    const rollBtn = duelRoot.querySelector<HTMLButtonElement>(
      `button[data-visual="${visual}"][data-roll]`,
    );
    if (rollBtn) rollBtn.disabled = !needRoll;
  }
}

/** Dice DOM pair for a seat given current visual map (or name-based for results). */
function seatDice(
  s: GameState,
  challengerId: string,
  defenderId: string,
  seat: DuelSeat,
): [HTMLElement, HTMLElement] {
  return diceElsForSeat(duelVisualMap(s, challengerId, defenderId), seat);
}

function seatDiceFromResult(
  s: GameState,
  r: NonNullable<GameState["lastDuelResult"]>,
  seat: DuelSeat,
): [HTMLElement, HTMLElement] {
  const c = s.players.find((p) => p.name === r.challengerName);
  const d = s.players.find((p) => p.name === r.defenderName);
  if (c && d) return diceElsForSeat(duelVisualMap(s, c.id, d.id), seat);
  return diceElsForSeat(
    { left: "challenger", right: "defender" },
    seat,
  );
}

function paintDuelDice(
  map: { left: DuelSeat; right: DuelSeat },
  d: {
    challengerRoll: { d1: number; d2: number } | null;
    defenderRoll: { d1: number; d2: number } | null;
  },
): void {
  for (const seat of ["challenger", "defender"] as DuelSeat[]) {
    const [a, b] = diceElsForSeat(map, seat);
    const roll =
      seat === "challenger" ? d.challengerRoll : d.defenderRoll;
    if (roll) {
      setDie(a, roll.d1);
      setDie(b, roll.d2);
    } else {
      setDie(a, "?");
      setDie(b, "?");
    }
  }
}

function syncDuelWords(): void {
  const title = document.getElementById("duel-title");
  if (title) title.textContent = DUEL_TITLE;
  const hint = document.getElementById("duel-hint");
  if (hint) hint.textContent = DUEL_HINT;
  duelRoot.querySelectorAll<HTMLButtonElement>("button[data-roll]").forEach((btn) => {
    btn.textContent = DUEL_ROLL_LABEL;
  });
}

function updateDuelModal(s: GameState | null): void {
  // Lab / AI resolve leaves await_duel before ceremony — keep panel + names visible
  if (s?.lastDuelResult && duelCeremonyOpen()) {
    syncDuelWords();
    const r = s.lastDuelResult;
    duelRoot.classList.remove("hidden");
    duelRoot.setAttribute("aria-hidden", "false");
    document.body.classList.add("handbook-open");
    applyDuelShipNames(s, r.challengerName, r.defenderName, r.nodeName);
    return;
  }

  if (!s || s.phase !== "await_duel" || !s.pendingDuel) {
    if (!duelCeremonyOpen()) {
      if (eventFramed === "duel") endEventFx();
      duelRoot.classList.add("hidden");
      duelRoot.setAttribute("aria-hidden", "true");
      if (!s?.lastDuelResult) document.body.classList.remove("handbook-open");
    }
    return;
  }
  const d = s.pendingDuel;
  const c = s.players.find((p) => p.id === d.challengerId)!;
  const def = s.players.find((p) => p.id === d.defenderId)!;
  const map = duelVisualMap(s, c.id, def.id);
  syncDuelWords();
  duelRoot.classList.remove("hidden");
  duelRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  setDuelSideActionsVisible(true);
  applyDuelShipNames(
    s,
    c.name,
    def.name,
    getNode(s.board, d.nodeId).name,
    c.id,
    def.id,
  );
  const mean = meanDiceTotal(s);
  duelStatus.textContent = [
    `Mean of game 2d6 totals: ${mean.toFixed(2)}`,
    DUEL_PICKS_HIDDEN,
    d.challengerStance && d.defenderStance
      ? DUEL_PICKS_LOCKED
      : "Choose High or Low on your side.",
  ].join("\n");

  syncDuelSideControls(s, d, map);
  paintDuelDice(map, d);

  const parts: string[] = [];
  if (d.challengerRoll && d.defenderRoll && d.challengerStance && d.defenderStance) {
    parts.push(
      `Stances: ${rocketTitle(c)}=${d.challengerStance} · ${rocketTitle(def)}=${d.defenderStance}`,
    );
  }
  duelDice.textContent = parts.join("\n");
}

async function maybeShowDuelResult(s: GameState): Promise<void> {
  if (!s.lastDuelResult) return;
  // Ceremony on the same panel — dice stay visible; footer shows winner
  duelRoot.classList.remove("hidden");
  duelRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  duelResultFooter.classList.add("hidden");
  const r = s.lastDuelResult;
  applyDuelShipNames(s, r.challengerName, r.defenderName, r.nodeName);
  const cPl = s.players.find((p) => p.name === r.challengerName);
  const dPl = s.players.find((p) => p.name === r.defenderName);
  const map =
    cPl && dPl
      ? duelVisualMap(s, cPl.id, dPl.id)
      : { left: "challenger" as DuelSeat, right: "defender" as DuelSeat };
  // Mark ceremony open so render() does not hide the panel mid-anim
  duelResultEl.classList.remove("hidden");
  const [c1, c2] = diceElsForSeat(map, "challenger");
  const [d1, d2] = diceElsForSeat(map, "defender");
  setDie(c1, "?", true);
  setDie(c2, "?", true);
  setDie(d1, "?", true);
  setDie(d2, "?", true);
  await animateDicePair(c1, c2, r.challengerRoll);
  await animateDicePair(d1, d2, r.defenderRoll);
  showDuelResultFooter(s);
}

/** True when `after` carries a duel result that `before` did not (or a different one). */
function isFreshDuelResult(before: GameState, after: GameState): boolean {
  const a = after.lastDuelResult;
  if (!a) return false;
  const b = before.lastDuelResult;
  if (!b) return true;
  return (
    a.summary !== b.summary ||
    a.winnerName !== b.winnerName ||
    a.loserName !== b.loserName ||
    a.challengerRoll.total !== b.challengerRoll.total ||
    a.defenderRoll.total !== b.defenderRoll.total ||
    a.challengerName !== b.challengerName ||
    a.defenderName !== b.defenderName ||
    after.gameTurn !== before.gameTurn
  );
}

/**
 * If a duel just resolved between two states, run the win/lose ceremony.
 * Always returns a state with `lastDuelResult` cleared after dismiss so the
 * next duel is not skipped when callers assign `state = after` (#52).
 */
function playDuelResultSound(r: DuelResult, s: GameState): void {
  cue("duelClash", "clash");
  const human = s.players.find((p) => p.agent === "human");
  if (!human || r.outcome === "tie") return;
  const mine = r.winnerName === human.name;
  const involved = mine || r.loserName === human.name;
  if (!involved) return;
  window.setTimeout(
    () => (mine ? cue("duelWin", "win") : cue("gameLoss", "lose")),
    260,
  );
}

async function presentNewDuelResult(
  before: GameState,
  after: GameState,
): Promise<GameState> {
  if (!isFreshDuelResult(before, after) || !after.lastDuelResult) {
    return after;
  }
  state = after;
  render();
  const clash = beginDuelClash(before, after);
  playDuelResultSound(after.lastDuelResult, after);
  await maybeShowDuelResult(after);
  clash?.();
  if (tableIsAllAi(after)) {
    await sleep(700);
    hideDuelResultSplash();
  } else {
    await waitForDuelResultDismiss();
  }
  // hideDuelResultSplash nulls state.lastDuelResult; never re-hand callers a stale result
  const cleared: GameState = {
    ...(state ?? after),
    lastDuelResult: null,
  };
  state = cleared;
  return cleared;
}

let duelResultWaiters: Array<() => void> = [];

function waitForDuelResultDismiss(): Promise<void> {
  if (duelResultEl.classList.contains("hidden")) return Promise.resolve();
  return new Promise((resolve) => {
    duelResultWaiters.push(resolve);
  });
}

function endScreenStory(s: GameState, winner: Player | undefined): string {
  const reason =
    s.endReason ??
    "One rocket lasted longer than the others.";
  const lengthBit = ` The game ran ${s.round} trip${s.round === 1 ? "" : "s"} around.`;
  if (!winner) return reason + lengthBit;
  const nw = formatMoney(netWorth(s, winner));
  const deeds = winner.properties.length;
  const depots = winner.properties.filter((id) => s.stations[id]).length;
  const history = ` The book names ${rocketTitle(winner)} the winner.`;
  const empire =
    deeds > 0 || depots > 0
      ? ` At the end: ${nw} · ${deeds} world${deeds === 1 ? "" : "s"} · ${depots} fuel stop${depots === 1 ? "" : "s"}.`
      : ` At the end: ${nw}.`;
  return reason + history + lengthBit + empire;
}

function renderEndBooks(s: GameState, winner: Player | undefined): void {
  const body = endBooks.querySelector("tbody");
  if (!body) return;
  const rows = winner ? assetSheetRows(s, winner.id) : [];
  body.replaceChildren();
  if (!rows.length) {
    endBooks.classList.add("hidden");
    return;
  }
  for (const r of rows) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<th scope="row">${escapeHtml(r.name)}</th><td>${formatMoney(r.mark)}</td><td>${formatMoney(r.income)}</td><td>${formatMoney(r.total)}</td>`;
    body.appendChild(tr);
  }
  endBooks.classList.remove("hidden");
}

function showEndScreen(s: GameState): void {
  submitGameTelemetry(s);
  const winner = s.players.find((p) => p.id === s.winnerId);
  const humanSeat = s.players.find((p) => p.agent === "human");
  if (humanSeat) {
    if (winner?.id === humanSeat.id) cue("gameWin", "win");
    else cue("gameLoss", "lose");
  } else if (winner) {
    cue("gameWin");
  }
  // Enhanced (#376): board-wide celebration beside the end screen; never awaited.
  if (winner && enhancedBoard.enabled()) {
    milestoneFx.celebrate(
      celebrationPlan(animMs, prefersReducedMotion(), animSpeed === "instant"),
      winner.color,
    );
  }
  const kicker = document.querySelector(".end-kicker") as HTMLElement | null;
  if (kicker) {
    kicker.textContent = winner
      ? "Outlasted the others"
      : "The book writes the end";
  }
  endTitle.textContent = winner ? prevailsHeadline(winner) : "Game over";
  endStory.textContent = endScreenStory(s, winner);
  if (winner?.agent === "human" && !s.isLabDrop) {
    const wins = recordJourneyWin(pageStorage(), {
      playerCount: s.config.playerCount,
      difficulty: s.config.aiDifficulty,
    });
    endWinRecord.textContent = `You've beaten Heliopoly ${wins.length} time${wins.length === 1 ? "" : "s"} on this device.`;
    endWinRecord.classList.remove("hidden");
  } else {
    endWinRecord.classList.add("hidden");
    endWinRecord.textContent = "";
  }
  renderEndBooks(s, winner);
  // Full field: flying first (by NW), then eliminated by exit round (earliest first)
  const flying = s.players
    .filter((p) => !p.eliminated)
    .sort((a, b) => netWorth(s, b) - netWorth(s, a));
  const fallen = s.players
    .filter((p) => p.eliminated)
    .sort((a, b) => {
      const ra = a.eliminatedOnRound ?? s.round;
      const rb = b.eliminatedOnRound ?? s.round;
      if (ra !== rb) return ra - rb;
      // Same round: chronological by shared gameTurn, then name
      const ta = a.eliminatedOnTurn ?? Number.MAX_SAFE_INTEGER;
      const tb = b.eliminatedOnTurn ?? Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return a.name.localeCompare(b.name);
    });
  const ordered = [...flying, ...fallen];
  endRanks.innerHTML = ordered
    .map((p, i) => {
      const mark = p.id === s.winnerId ? " ★" : "";
      if (p.eliminated) {
        const r =
          p.eliminatedOnRound != null
            ? `round ${p.eliminatedOnRound}`
            : p.eliminatedOnTurn != null
              ? `round ? (turn ${p.eliminatedOnTurn})`
              : "round ?";
        const why = p.eliminatedReason ? ` · ${p.eliminatedReason}` : "";
        return `<div>${i + 1}. ${rocketTitle(p)}${mark} — out ${r}${why}</div>`;
      }
      return `<div>${i + 1}. ${rocketTitle(p)}${mark} — ${formatMoney(netWorth(s, p))} · flying</div>`;
    })
    .join("");
  endRoot.classList.remove("hidden");
  endRoot.setAttribute("aria-hidden", "false");
}

function hideEndScreen(): void {
  endRoot.classList.add("hidden");
  endRoot.setAttribute("aria-hidden", "true");
  milestoneFx.clearCelebration(); // #376
}

/** Show arrival fx now, or queue them if a blocking card is about to open. */
function showArrivalFx(before: GameState, after: GameState, fire: () => void): void {
  const cardOpens =
    !!after.pendingAnnouncement || isFreshDuelResult(before, after);
  if (cardOpens) {
    fxDeferred.defer(() => {
      if (enhancedBoard.enabled()) fire();
    });
  } else fire();
}

/** Blocking card dismissed (or none opened): play any queued arrival fx. */
function flushArrivalFx(): void {
  fxDeferred.flush();
}

/** Enhanced toggle-off / New Game / restart: drop live and pending fx. */
function clearAllFx(): void {
  turnFxReset();
  endEventFx();
  fxDeferred.cancel();
  deltaFx.clear();
  milestoneFx.clear(); // #376
}

async function applyActionAnimated(
  before: GameState,
  action: PlayerAction,
): Promise<GameState> {
  const actor = currentPlayer(before);
  const from = actor.position;
  let after = applyAction(before, action);

  // Enhanced (#374): signed chips + space reactions from the state diff.
  // Fire-and-forget overlay; never awaited, never touches state.
  // Timed arrival effects from earlier actions finish their own TTL; only
  // Instant-held ones are dropped here.
  deltaFx.actionStart();
  const fx = enhancedBoard.enabled() ? extractBoardDeltas(before, after) : null;
  if (fx) {
    deltaFx.show(fx, fxShowOpts(before, "depart"));
    cueDeltas(fx, "depart", before);
  }

  if (action.type === "roll") cue("diceRoll", "tap");
  // Enhanced (#378): human travel roll tumbles two dice on the board stage.
  // Not awaited: the dice never delay the roll or the move.
  if (action.type === "roll") {
    if (enhancedBoard.enabled() && actor.agent === "human" && after.lastRoll) {
      void travelDice.show(after.lastRoll).then(() => {
        if (travelDice.active()) journeyCue("diceSettle"); // #376: skipped if cleared early
      });
    }
  }
  if (action.type === "move") travelDice.settleNow(); // settled before first hop
  if (action.type === "buy" && after.owners !== before.owners) {
    cue("claim", "claim");
  }

  if (action.type === "move") {
    const afterActor = after.players.find((p) => p.id === actor.id)!;
    const moved = afterActor.position !== from;
    const br = before.breakSpaces;
    const total = before.lastRoll?.total ?? 0;
    const steps = Math.max(0, total - br);
    if (moved && steps > 0) {
      const path = walkMovePath(
        before.board,
        from,
        steps,
        effectiveMoveDirection(before, actor),
      );
      // Enhanced (#373): full route (all stops up to the roll) + chosen break stop.
      const route = enhancedBoard.enabled()
        ? {
            stops: walkMovePath(before.board, from, total, actor.moveDirection).stops,
            breakIndex: breakIndexFor(br, steps),
            color: actor.color,
          }
        : undefined;
      await animatePath(actor.id, path.frames, actor.agent === "ai", route);
    }
  }
  if (action.type === "move" || action.type === "end_turn") travelDice.clear();
  if (fx && enhancedBoard.enabled()) {
    // A blocking clerk / duel card would hide these: defer until it dismisses.
    const snap = after;
    showArrivalFx(before, snap, () => {
      deltaFx.show(fx, fxShowOpts(snap, "arrive"));
      cueDeltas(fx, "arrive", snap);
      playRotationFlourish(before, snap);
    });
  }

  // Animate duel dice when human just rolled in a duel
  if (
    action.type === "duel_roll" &&
    after.pendingDuel?.challengerRoll &&
    before.pendingDuel &&
    !before.pendingDuel.challengerRoll
  ) {
    const d = after.pendingDuel;
    const [a, b] = seatDice(after, d.challengerId, d.defenderId, "challenger");
    await animateDicePair(a, b, after.pendingDuel.challengerRoll);
  }
  if (
    action.type === "duel_roll" &&
    after.pendingDuel?.defenderRoll &&
    before.pendingDuel &&
    !before.pendingDuel.defenderRoll
  ) {
    const d = after.pendingDuel;
    const [a, b] = seatDice(after, d.challengerId, d.defenderId, "defender");
    await animateDicePair(a, b, after.pendingDuel.defenderRoll);
  }

  const afterAction = after;
  after = resolveDuelAiFully(after);
  // Enhanced (#374): duel knockback rent happens in the auto-resolve step.
  if (enhancedBoard.enabled() && after !== afterAction) {
    const dfx = extractBoardDeltas(afterAction, after);
    const snap = after;
    showArrivalFx(before, snap, () => {
      deltaFx.show(dfx, fxShowOpts(snap, "arrive"));
      cueDeltas(dfx, "arrive", snap);
    });
  }
  after = await presentNewDuelResult(before, after);
  after = await presentAnnouncementIfAny(after);
  flushArrivalFx();
  return after;
}

async function runAiUntilHumanOrEnd(s: GameState): Promise<GameState> {
  let cur = s;
  let guard = 0;
  const allAi = tableIsAllAi(s);
  const maxSteps = allAi ? 8000 : 600;
  while (guard++ < maxSteps && cur.phase !== "game_over") {
    const preResolve = cur;
    cur = resolveDuelAiFully(cur);
    cur = await presentNewDuelResult(preResolve, cur);
    cur = await presentAnnouncementIfAny(cur);
    if (cur.phase === "game_over") break;
    if (humanDuelNeedsInput(cur)) break;
    // Pause AI until player closes duel result splash
    if (!duelResultEl.classList.contains("hidden")) break;
    if (!announceRoot.classList.contains("hidden")) break;

    if (humanAuctionNeedsInput(cur)) break;

    // Charter alert pick (#107): human must act; AI auto-resolves
    if (cur.pendingCharterChoice) {
      const chooser = cur.players.find(
        (x) => x.id === cur.pendingCharterChoice!.chooserId,
      );
      if (chooser?.agent === "human") break;
      cur = resolveCharterChoiceIfAi(cur);
      state = cur;
      render();
      continue;
    }

    const p = currentPlayer(cur);
    if (!p.eliminated && p.agent === "human" && cur.phase !== "await_duel") {
      break;
    }
    if (p.eliminated) {
      cur = applyAction(cur, { type: "end_turn" });
      state = cur;
      render();
      continue;
    }
    if (cur.phase === "await_duel") {
      const pre = cur;
      const action = heuristicAI(cur);
      cur = applyAction(cur, action);
      cur = resolveDuelAiFully(cur);
      cur = await presentNewDuelResult(pre, cur);
      cur = await presentAnnouncementIfAny(cur);
      state = cur;
      render();
      if (!duelResultEl.classList.contains("hidden")) break;
      continue;
    }

    const action = heuristicAI(cur);
    cur = await applyActionAnimated(cur, action);
    state = cur;
    render();
    if (action.type !== "roll") {
      // Enhanced (#375): Fast compresses the AI pause; Normal equals Classic.
      await sleep(
        enhancedBoard.enabled()
          ? aiPauseBaseMs(animSpeed, AI_ACTION_PAUSE_MS)
          : AI_ACTION_PAUSE_MS,
      );
    }
  }
  return cur;
}

async function commitState(next: GameState): Promise<void> {
  clearAllFx(); // new game / restart: drop live + pending chips (#374)
  hideWelcomeCard();
  state = next;
  setSetupCollapsed(true);
  btnQuit.classList.remove("hidden");
  hideEndScreen();
  render();
  if (state.phase !== "game_over") {
    setBusy(true);
    try {
      state = await runAiUntilHumanOrEnd(state);
    } finally {
      setBusy(false);
    }
  }
  render();
  if (state.phase === "game_over") {
    state = await presentAnnouncementIfAny(state);
    showEndScreen(state);
  }
}

async function act(action: PlayerAction): Promise<void> {
  if (!state || state.phase === "game_over" || animating) return;

  if (action.type === "auction_bid") {
    if (!humanAuctionNeedsInput(state)) return;
    setBusy(true);
    try {
      const after = await applyActionAnimated(state, action);
      state = after;
      render();
      if (state.phase !== "game_over") {
        state = await runAiUntilHumanOrEnd(state);
      }
    } finally {
      setBusy(false);
    }
    render();
    if (state?.phase === "game_over") {
      state = await presentAnnouncementIfAny(state);
      showEndScreen(state);
    }
    return;
  }

  // Duel actions allowed for human even if not "current" seat for defender
  if (action.type === "duel_stance" || action.type === "duel_roll") {
    setBusy(true);
    try {
      let s = state;
      if (s.pendingDuel) {
        const d = s.pendingDuel;
        const c = s.players.find((p) => p.id === d.challengerId)!;
        const def = s.players.find((p) => p.id === d.defenderId)!;
        let actorId = s.players[s.currentPlayerIndex].id;
        if (action.type === "duel_stance") {
          if (c.agent === "human" && d.challengerStance === null)
            actorId = c.id;
          else if (def.agent === "human" && d.defenderStance === null)
            actorId = def.id;
        } else {
          if (
            c.agent === "human" &&
            d.challengerStance &&
            d.defenderStance &&
            d.challengerRoll === null
          )
            actorId = c.id;
          else if (
            def.agent === "human" &&
            d.challengerStance &&
            d.defenderStance &&
            d.defenderRoll === null
          )
            actorId = def.id;
        }
        const idx = s.players.findIndex((p) => p.id === actorId);
        if (idx >= 0) {
          s = { ...s, currentPlayerIndex: idx };
        }
      }
      const before = s;
      let after = applyAction(s, action);

      // Animate this pilot's dice if they just rolled
      if (action.type === "duel_roll" && before.pendingDuel && after.pendingDuel) {
        const bd = before.pendingDuel;
        const ad = after.pendingDuel;
        if (!bd.challengerRoll && ad.challengerRoll) {
          const [a, b] = seatDice(after, ad.challengerId, ad.defenderId, "challenger");
          await animateDicePair(a, b, ad.challengerRoll);
        }
        if (!bd.defenderRoll && ad.defenderRoll) {
          const [a, b] = seatDice(after, ad.challengerId, ad.defenderId, "defender");
          await animateDicePair(a, b, ad.defenderRoll);
        }
      } else if (
        action.type === "duel_roll" &&
        before.pendingDuel &&
        after.lastDuelResult
      ) {
        const r = after.lastDuelResult;
        const [c1, c2] = seatDiceFromResult(after, r, "challenger");
        const [d1, d2] = seatDiceFromResult(after, r, "defender");
        await animateDicePair(c1, c2, r.challengerRoll);
        await animateDicePair(d1, d2, r.defenderRoll);
      }

      after = resolveDuelAiFully(after);
      if (
        after.lastDuelResult &&
        before.pendingDuel &&
        !before.lastDuelResult
      ) {
        const r = after.lastDuelResult;
        const [c1, c2] = seatDiceFromResult(after, r, "challenger");
        const [d1, d2] = seatDiceFromResult(after, r, "defender");
        setDie(c1, r.challengerRoll.d1);
        setDie(c2, r.challengerRoll.d2);
        setDie(d1, r.defenderRoll.d1);
        setDie(d2, r.defenderRoll.d2);
      }

      // Enhanced (#374): one diff for the whole human duel step (knockback
      // rent, fuel, eliminations), incl. the AI auto-resolve; not emitted twice.
      deltaFx.actionStart();
      if (enhancedBoard.enabled()) {
        const dfx = extractBoardDeltas(before, after);
        const snap = after;
        showArrivalFx(before, snap, () => {
      deltaFx.show(dfx, fxShowOpts(snap, "arrive"));
      cueDeltas(dfx, "arrive", snap);
    });
      }
      after = await presentNewDuelResult(before, after);
      // A clerk card queued behind the duel result flushes on its own dismiss.
      if (!after.pendingAnnouncement) flushArrivalFx();
      state = after;
      render();
      if (
        state.phase !== "game_over" &&
        !humanDuelNeedsInput(state) &&
        duelResultEl.classList.contains("hidden")
      ) {
        state = await runAiUntilHumanOrEnd(state);
      }
    } finally {
      setBusy(false);
    }
    render();
    if (state?.phase === "game_over") {
      state = await presentAnnouncementIfAny(state);
      showEndScreen(state);
    }
    return;
  }

  const p = currentPlayer(state);
  if (p.agent !== "human") return;
  setBusy(true);
  try {
    const after = await applyActionAnimated(state, action);
    state = after;
    render();
    if (state.phase !== "game_over") {
      state = await runAiUntilHumanOrEnd(state);
    }
  } finally {
    setBusy(false);
  }
  render();
  if (state?.phase === "game_over") {
    state = await presentAnnouncementIfAny(state);
    showEndScreen(state);
  }
}

function hideWelcomeCard(): void {
  document.getElementById("welcome-card")?.classList.add("hidden");
}

function startGame(human: boolean): void {
  if (animating) return;
  hideWelcomeCard();
  visualNode = {};
  void commitState(
    createGame({
      playerCount: Number(playerCountInput.value) || 4,
      humanSeat: human,
      humanName: human ? selectedHumanName() : "Venture",
      humanPropellant: selectedPropellant(),
      aiDifficulty: selectedAiDifficulty(),
      seed: Date.now() >>> 0,
    }),
  );
}

document
  .getElementById("btn-handbook-header")
  ?.addEventListener("click", () => handbook.open());

/** Gravity Duel panel → Ops Manual Gravity Duel topic (#21). */
document.getElementById("btn-duel-handbook")?.addEventListener("click", (ev) => {
  ev.stopPropagation();
  handbook.open("duel");
});

/**
 * Full player-facing log retained in state (see LOG_RETAIN_MAX in rules).
 * Log panel UI still shows only a recent window for performance.
 */
function gameLogText(): string {
  if (!state?.log.length) return "";
  return state.log
    .filter((line) => !/↺|^\s*seed\[/i.test(line))
    .join("\n");
}

function flashCopyButton(btn: HTMLButtonElement, idleLabel: string): void {
  btn.classList.add("copied");
  const prev = btn.textContent;
  btn.textContent = "Copied";
  window.setTimeout(() => {
    btn.classList.remove("copied");
    btn.textContent = prev || idleLabel;
  }, 1600);
}

async function copyGameLog(feedbackBtn?: HTMLButtonElement): Promise<void> {
  const text = gameLogText();
  if (!text) return;
  const btn = feedbackBtn ?? btnCopyLog;
  try {
    await navigator.clipboard.writeText(text);
    flashCopyButton(btn, btn === btnCopyLog ? "Copy" : "Copy the story");
  } catch {
    // Fallback for non-secure contexts
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      flashCopyButton(btn, btn === btnCopyLog ? "Copy" : "Copy the story");
    } finally {
      document.body.removeChild(ta);
    }
  }
}

btnCopyLog.addEventListener("click", () => {
  void copyGameLog(btnCopyLog);
});

const btnEndCopyLog = document.getElementById(
  "end-copy-log",
) as HTMLButtonElement | null;
btnEndCopyLog?.addEventListener("click", () => {
  void copyGameLog(btnEndCopyLog);
});

/** Charter standings: any text on a rocket's row → that seat's dossier. */
function standingsRowFromEvent(e: Event): HTMLElement | null {
  return (
    ((e.target as HTMLElement | null)?.closest?.(".rank-row") as HTMLElement | null) ??
    null
  );
}

/** Rocket picked for the pending vibe_kick card, pending confirm (#341). */
let vibeKickSelectedId: string | null = null;

function onStandingsActivate(row: HTMLElement): void {
  if (!state || animating) return;
  const pc = state.pendingCharterChoice;
  const kickId = row.getAttribute("data-kick-id");
  if (pc?.kind === "vibe_kick" && kickId) {
    const chooser = state.players.find((x) => x.id === pc.chooserId);
    if (chooser?.agent === "human") {
      vibeKickSelectedId = kickId;
      render();
      return;
    }
  }
  const id = row.getAttribute("data-dossier-id");
  if (id) dossier.open(id);
}

document.getElementById("charter-choice-hint")?.addEventListener("click", (e) => {
  if (!state) return;
  const btn = (e.target as HTMLElement | null)?.closest?.(
    "[data-charter-action]",
  ) as HTMLElement | null;
  if (!btn) return;
  const choiceAction = btn.getAttribute("data-charter-action");
  if (choiceAction === "vibe-kick-confirm") {
    const targetId = vibeKickSelectedId;
    if (!targetId) return;
    vibeKickSelectedId = null;
    void act({ type: "charter_kick", targetPlayerId: targetId });
  } else if (choiceAction === "vibe-kick-cancel") {
    vibeKickSelectedId = null;
    render();
  } else if (choiceAction === "vibe-kick-none") {
    void act({ type: "charter_kick", targetPlayerId: "" });
  }
});

rankingsEl.addEventListener("click", (e) => {
  const row = standingsRowFromEvent(e);
  if (!row) return;
  e.preventDefault();
  onStandingsActivate(row);
});
rankingsEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const row = standingsRowFromEvent(e);
  if (!row) return;
  e.preventDefault();
  onStandingsActivate(row);
});

function pageStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** True when a sheet still covers the board. Home is its own layer. */
function clearHandbookOpenIfIdle(): void {
  const idle = [
    duelRoot,
    labRoot,
    arcadeRoot,
    eacRoot,
    botEvoRoot,
    pipesRoot,
    tilesRoot,
    urpRoot,
    deseretRoot,
    document.getElementById("handbook-root"),
    document.getElementById("motor-works-root"),
  ].every((el) => !el || el.classList.contains("hidden"));
  if (idle) document.body.classList.remove("handbook-open");
}

function syncLabDoor(): void {
  const sessions = readArcadeSessionsCompleted(pageStorage());
  const open = isLabUnlocked(sessions);
  doorLabBtn.disabled = !open;
  doorLabBtn.setAttribute("aria-disabled", open ? "false" : "true");
  doorLabBtn.classList.toggle("is-locked", !open);
  doorLabLock.hidden = open;
}

function focusArcadeDoor(): void {
  const btn = document.getElementById("door-arcade") as HTMLButtonElement | null;
  btn?.focus();
}

function showHome(): void {
  syncLabDoor();
  homeRoot.classList.remove("hidden");
  homeRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("home-open");
  document.getElementById("app")?.setAttribute("inert", "");
  focusArcadeDoor();
}

function hideHome(): void {
  homeRoot.classList.add("hidden");
  homeRoot.setAttribute("aria-hidden", "true");
  document.body.classList.remove("home-open");
  document.getElementById("app")?.removeAttribute("inert");
}

function openLab(): void {
  hideHome();
  labRoot.classList.remove("hidden");
  labRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
}

function closeLab(opts?: { returnHome?: boolean }): void {
  const returnHome = opts?.returnHome !== false;
  labRoot.classList.add("hidden");
  labRoot.setAttribute("aria-hidden", "true");
  clearHandbookOpenIfIdle();
  if (returnHome) showHome();
}

function openArcade(): void {
  hideHome();
  arcadeRoot.classList.remove("hidden");
  arcadeRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
}

function closeArcade(): void {
  arcadeRoot.classList.add("hidden");
  arcadeRoot.setAttribute("aria-hidden", "true");
  clearHandbookOpenIfIdle();
  showHome();
}

/** Armed when an Arcade toy opens. One exit increments the Lab gate. */
let arcadeToyArmed = false;

function armArcadeSession(): void {
  arcadeToyArmed = true;
}

function noteArcadeSessionExit(): void {
  if (!arcadeToyArmed) return;
  arcadeToyArmed = false;
  recordArcadeSessionExit(pageStorage());
  syncLabDoor();
}

/** —— Which is larger? multi-script compare drill (#81 / #76) —— */
let eacState: CompareDrillState | null = null;
let eacScript: NumberScriptId = "eastern-arabic";

const eacHintEl = document.querySelector(".eac-hint") as HTMLElement | null;
const eacTitleEl = document.getElementById("eac-title");
const eacKickerEl = document.querySelector("#eac-root .handbook-kicker");

function isEacOpen(): boolean {
  return !eacRoot.classList.contains("hidden");
}

function eacFormat(n: number): string {
  return formatNumberScript(eacScript, n);
}

function eacSetWestern(el: HTMLElement, value: number | null): void {
  if (value === null) {
    el.textContent = "";
    el.classList.add("hidden");
    return;
  }
  el.textContent = String(value);
  el.classList.remove("hidden");
}

function eacSyncChrome(): void {
  const pack = NUMBER_SCRIPT_PACKS[eacScript];
  if (eacTitleEl) eacTitleEl.textContent = pack.overlayTitle;
  if (eacKickerEl) eacKickerEl.textContent = pack.kicker;
  if (eacHintEl) {
    // Plain text. The old Eastern Arabic hint used < > and innerHTML ate them as a tag.
    eacHintEl.textContent = compareHint(pack);
  }
  // Binary / CJK / Hebrew may need slightly different glyph rendering
  eacRoot.dataset.script = eacScript;
  eacLeftGlyph.classList.toggle("eac-glyph-binary", eacScript === "binary");
  eacRightGlyph.classList.toggle("eac-glyph-binary", eacScript === "binary");
  eacLeftGlyph.classList.toggle("eac-glyph-cjk", eacScript === "chinese" || eacScript === "korean");
  eacRightGlyph.classList.toggle("eac-glyph-cjk", eacScript === "chinese" || eacScript === "korean");
  eacLeftGlyph.classList.toggle("eac-glyph-hebrew", eacScript === "hebrew");
  eacRightGlyph.classList.toggle("eac-glyph-hebrew", eacScript === "hebrew");
}

function renderEacRecap(): void {
  if (!eacState || eacState.phase !== "won" || eacState.cleanClears.length === 0) {
    eacRecapEl.innerHTML = "";
    eacRecapEl.classList.add("hidden");
    return;
  }
  eacRecapEl.classList.remove("hidden");
  const pack = NUMBER_SCRIPT_PACKS[eacScript];
  eacRecapEl.innerHTML = eacState.cleanClears
    .map((c) => {
      const leftG = eacFormat(c.left);
      const rightG = eacFormat(c.right);
      const leftLarger = c.larger === "left" ? " is-larger" : "";
      const rightLarger = c.larger === "right" ? " is-larger" : "";
      return `<div class="eac-recap-row">
        <p class="eac-recap-label">${pack.levelLabel(c.round)}</p>
        <div class="eac-recap-pair">
          <span class="eac-recap-side${leftLarger}">
            <span class="eac-recap-east">${leftG}</span>
            <span class="eac-recap-west">${c.left}</span>
          </span>
          <span class="eac-recap-vs">vs</span>
          <span class="eac-recap-side${rightLarger}">
            <span class="eac-recap-east">${rightG}</span>
            <span class="eac-recap-west">${c.right}</span>
          </span>
        </div>
      </div>`;
    })
    .join("");
}

function renderEac(): void {
  if (!eacState) return;
  const pack = NUMBER_SCRIPT_PACKS[eacScript];
  const ended = eacState.phase === "won" || eacState.phase === "lost";
  eacPlayEl.classList.toggle("hidden", ended);
  eacEndEl.classList.toggle("hidden", !ended);
  eacAttemptsEl.textContent = `${eacState.attempts} / ${MAX_COMPARE_ROUNDS}`;

  if (eacState.phase === "won") {
    eacRoundEl.textContent = "Complete";
    eacEndTitle.textContent = "Nice work";
    eacEndBlurb.textContent =
      "You finished all three levels with no hint on those tries. Here is what you saw, next to the numbers you already know:";
    renderEacRecap();
    return;
  }
  if (eacState.phase === "lost") {
    eacRoundEl.textContent = "Out of tries";
    eacEndTitle.textContent = "That’s all this time";
    eacEndBlurb.textContent = `You used all ${MAX_COMPARE_ROUNDS} tries before finishing the three levels. Play again when you’re ready.`;
    eacRecapEl.innerHTML = "";
    eacRecapEl.classList.add("hidden");
    return;
  }

  eacRecapEl.innerHTML = "";
  eacRecapEl.classList.add("hidden");
  eacRoundEl.textContent = pack.levelLabel(eacState.round);
  const leftGlyph = eacFormat(eacState.left);
  const rightGlyph = eacFormat(eacState.right);
  eacLeftGlyph.textContent = leftGlyph;
  eacRightGlyph.textContent = rightGlyph;
  const showLeftWest = eacState.hintSide === "left";
  const showRightWest = eacState.hintSide === "right";
  eacSetWestern(eacLeftWest, showLeftWest ? eacState.left : null);
  eacSetWestern(eacRightWest, showRightWest ? eacState.right : null);
  eacLeftBtn.setAttribute(
    "aria-label",
    showLeftWest ? `Left number ${leftGlyph} (${eacState.left})` : `Left number ${leftGlyph}`,
  );
  eacRightBtn.setAttribute(
    "aria-label",
    showRightWest
      ? `Right number ${rightGlyph} (${eacState.right})`
      : `Right number ${rightGlyph}`,
  );
  eacHintBtn.disabled = eacState.hintUsed;
  if (eacPlaceHintEl) {
    const show = eacState.lastMissSameLead;
    eacPlaceHintEl.classList.toggle("hidden", !show);
    eacPlaceHintEl.textContent = show ? SAME_LEAD_HINT : "";
  }
}

function openNumberCompare(script: NumberScriptId): void {
  eacScript = script;
  eacState = startCompareDrill();
  eacSyncChrome();
  renderEac();
  // #193 — keep Lab under the drill so ✕ returns to the list, not the board.
  eacRoot.classList.remove("hidden");
  eacRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  eacLeftBtn.focus();
}

function closeEasternArabicCompare(): void {
  eacRoot.classList.add("hidden");
  eacRoot.setAttribute("aria-hidden", "true");
  eacState = null;
  clearHandbookOpenIfIdle();
}

/** —— U.R.P., control tower (#292) —— */
const URP_ROCKET_COLORS = ["#e2b14a", "#3db8c5", "#d46a3a", "#7aa2ff", "#c86bdb"];
let urpState: UrpTowerState | null = null;
let urpPadRo: ResizeObserver | null = null;
let urpTimerInterval: number | null = null;
let urpTimerStart = 0;
let urpTimerSpent = 0;
let urpPaused = false;
let urpDepartTimer: number | null = null;
const URP_PAD_AIM = 44;
const URP_PAD_MAX = 56;
const URP_PAD_GAP = 4;
const URP_PAD_EDGE = 4;

function isUrpOpen(): boolean {
  return !urpRoot.classList.contains("hidden");
}

function urpRocketSvg(color: string): string {
  return `<svg viewBox="0 0 32 32" aria-hidden="true">
    <path fill="${color}" d="M16 1.2c4 7.2 5.4 11.6 5.4 17.6h-10.8C10.6 12.8 12 8.4 16 1.2z"/>
    <circle cx="16" cy="12.5" r="2.4" fill="#0b1020"/>
    <path fill="${color}" d="M10.4 18.2 4.6 27.2h7.2L14 18.2zm11.2 0 5.8 9H20L18 18.2z"/>
    <path fill="#f4d36a" d="M13.6 26.4h4.8l-1 4.2h-2.8z"/>
  </svg>`;
}

function urpGhostRocketSvg(): string {
  return `<svg viewBox="0 0 32 32" aria-hidden="true" class="urp-ghost">
    <path fill="none" stroke="rgba(201,162,39,0.25)" stroke-width="1.2" d="M16 1.2c4 7.2 5.4 11.6 5.4 17.6h-10.8C10.6 12.8 12 8.4 16 1.2z"/>
    <path fill="none" stroke="rgba(201,162,39,0.25)" stroke-width="1.2" d="M10.4 18.2 4.6 27.2h7.2L14 18.2zm11.2 0 5.8 9H20L18 18.2z"/>
  </svg>`;
}

function urpSetStatus(text: string): void {
  urpStatusEl.textContent = text;
  urpStatusEl.classList.remove("is-good", "is-fine");
}

function urpFieldEl(): HTMLElement {
  return urpPadsEl.parentElement as HTMLElement;
}

function layoutUrpApron(pads: NodeListOf<HTMLElement>): void {
  const field = urpFieldEl();
  const w = field.clientWidth;
  const h = field.clientHeight;
  const fr = field.getBoundingClientRect();
  urpApronEl.setAttribute("viewBox", `0 0 ${w} ${h}`);
  urpApronEl.setAttribute("width", String(w));
  urpApronEl.setAttribute("height", String(h));
  const pts = [...pads].map((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2 - fr.x, y: r.y + r.height / 2 - fr.y };
  });
  let path = urpApronEl.querySelector("path");
  if (!path) {
    path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    urpApronEl.appendChild(path);
  }
  if (pts.length < 2) {
    path.setAttribute("d", "");
    return;
  }
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i]!.x} ${pts[i]!.y}`;
  }
  path.setAttribute("d", d);
}

function urpCenterSpan(w: number, h: number, size: number, tall: boolean): number {
  const alongX = w - URP_PAD_EDGE * 2 - size;
  const alongY = h - URP_PAD_EDGE * 2 - size;
  if (alongX <= 0 || alongY <= 0) return 0;
  return tall ? Math.hypot(alongX, alongY) : alongX;
}

function urpPadSize(w: number, h: number, n: number, tall: boolean): number {
  const cross = tall ? w : h;
  for (let size = URP_PAD_MAX; size >= 28; size--) {
    if (size > cross - URP_PAD_EDGE * 2) continue;
    const span = n <= 1 ? 0 : (n - 1) * (size + URP_PAD_GAP);
    if (span <= urpCenterSpan(w, h, size, tall) + 0.01) return size;
  }
  return 28;
}

function urpPadsThatFit(w: number, h: number, tall: boolean): number {
  let best = 4;
  for (let n = 4; n <= 12; n++) {
    if (urpPadSize(w, h, n, tall) >= URP_PAD_AIM) best = n;
  }
  return best;
}

function layoutUrpPads(): void {
  if (!urpState) return;
  const field = urpFieldEl();
  const n = urpState.padCount;
  const w = field.clientWidth;
  const h = field.clientHeight;
  if (w < 8 || h < 8) return;
  const tall = h > w;
  setUrpLayoutCap(urpPadsThatFit(w, h, tall));
  const size = urpPadSize(w, h, n, tall);
  const pads = urpPadsEl.querySelectorAll<HTMLElement>(".urp-pad");
  const r = size / 2;
  pads.forEach((el, i) => {
    const t = n <= 1 ? 0 : i / (n - 1);
    let x: number;
    let y: number;
    if (tall) {
      const x0 = URP_PAD_EDGE + r;
      const y0 = h - URP_PAD_EDGE - r;
      const x1 = w - URP_PAD_EDGE - r;
      const y1 = URP_PAD_EDGE + r;
      x = x0 + (x1 - x0) * t - r;
      y = y0 + (y1 - y0) * t - r;
    } else {
      const span = n <= 1 ? 0 : (n - 1) * (size + URP_PAD_GAP);
      const x0 = URP_PAD_EDGE + r + Math.max(0, (w - URP_PAD_EDGE * 2 - size - span) / 2);
      x = x0 + t * span - r;
      y = h / 2 - r;
    }
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  });
  layoutUrpApron(pads);
}

function hideUrpResult(): void {
  urpResultEl.classList.add("hidden");
  urpResultEl.classList.remove("is-good", "is-fine");
}

function urpStopTimer(): void {
  if (urpTimerInterval !== null) {
    clearInterval(urpTimerInterval);
    urpTimerInterval = null;
  }
}

function urpClearDepartTimer(): void {
  if (urpDepartTimer !== null) {
    clearTimeout(urpDepartTimer);
    urpDepartTimer = null;
  }
}

function urpPaintTimer(elapsed: number): void {
  if (!urpState) return;
  const pct = Math.max(0, 1 - elapsed / urpState.timerMs);
  urpTimerFillEl.style.width = `${pct * 100}%`;
  urpTimerFillEl.classList.toggle("is-low", pct < 0.25);
}

function urpStartTimer(resume = false): void {
  urpStopTimer();
  if (!urpState) return;
  const stage = stageConfig(urpState);
  if (!stage.timed || urpState.phase !== "playing") {
    urpTimerTrackEl.hidden = true;
    if (!resume) urpTimerSpent = 0;
    return;
  }
  urpTimerTrackEl.hidden = false;
  if (!resume) urpTimerSpent = 0;
  urpPaintTimer(urpTimerSpent);
  if (urpPaused) return;
  urpTimerStart = Date.now() - urpTimerSpent;
  urpTimerInterval = window.setInterval(() => {
    if (!urpState || urpState.phase !== "playing" || urpPaused) {
      urpStopTimer();
      return;
    }
    const elapsed = Date.now() - urpTimerStart;
    urpPaintTimer(elapsed);
    if (elapsed >= urpState.timerMs) {
      urpTimerSpent = 0;
      urpStopTimer();
      urpState = handleTimeout(urpState);
      renderUrp();
    }
  }, 60);
}

function urpArmDepart(): void {
  urpClearDepartTimer();
  if (urpPaused || !urpState || urpState.pendingDeparture === null) return;
  urpDepartTimer = window.setTimeout(() => {
    urpDepartTimer = null;
    if (!urpState || urpState.pendingDeparture === null || urpPaused) return;
    urpState = acknowledgeDeparture(urpState);
    renderUrp();
    if (!urpPaused) urpStartTimer();
  }, 550);
}

function urpSyncPause(): void {
  const playing = !!urpState && urpState.phase === "playing";
  urpPauseBtn.hidden = !playing;
  urpPauseBtn.textContent = urpPaused ? "Resume" : "Pause";
  urpPauseBtn.setAttribute("aria-pressed", urpPaused ? "true" : "false");
  urpPausedEl.classList.toggle("hidden", !urpPaused || !playing);
}

function toggleUrpPause(): void {
  if (!urpState || urpState.phase !== "playing") return;
  urpPaused = !urpPaused;
  if (urpPaused) {
    if (urpTimerInterval !== null) urpTimerSpent = Date.now() - urpTimerStart;
    urpStopTimer();
    urpClearDepartTimer();
  } else {
    urpStartTimer(true);
    urpArmDepart();
  }
  renderUrp();
}

function urpRenderHud(): void {
  if (!urpState) return;
  const stage = stageConfig(urpState);
  urpStageLabelEl.textContent = `Stage ${urpState.stageIndex + 1}: ${stage.name}`;
  urpScoreLabelEl.textContent = `${urpState.score} pts`;
  urpRuleLabelEl.textContent = urpRuleText(stage.gap);
  const occCount = urpState.occupied.length;
  urpShipLabelEl.textContent = occCount > 0 ? `${occCount} parked` : "";

  urpClRowEl.innerHTML = "";
  const clLbl = document.createElement("span");
  clLbl.className = "urp-cl-lbl";
  clLbl.textContent = "CL";
  urpClRowEl.appendChild(clLbl);
  for (let i = 0; i < URP_MAX_CLEARANCES; i++) {
    const pip = document.createElement("span");
    pip.className = "urp-cl-pip";
    if (i >= urpState.clearances) pip.classList.add("is-off");
    if (i === urpState.clearances - 1 && urpState.clearances <= 2) pip.classList.add("is-dying");
    urpClRowEl.appendChild(pip);
  }

  const quota = barQuota(stage, urpState.barsCompleted);
  const barNum = urpState.barsCompleted + 1;
  urpBarLabelEl.textContent = `Bar ${barNum} / ${URP_BARS_TO_PROMOTE}`;
  const pct = Math.min(100, (urpState.barFill / quota) * 100);
  urpBarFillEl.style.width = `${pct}%`;
}

function showUrpResult(state: UrpTowerState): void {
  urpStopTimer();
  const card = buildResultsCard({
    gameName: URP_TOWER_TITLE,
    level: urpTowerLevelLabel(state),
    stats: urpTowerStatsLine(state),
  });
  urpResultHeadlineEl.textContent = card.headline;
  urpResultStatsEl.innerHTML = "";
  const stats: [string, string][] = [
    ["Score", String(state.score)],
    ["Parked", String(state.parks)],
    ["Stage", `${state.stageIndex + 1}: ${stageConfig(state).name}`],
  ];
  for (const [lbl, val] of stats) {
    const l = document.createElement("span");
    l.className = "urp-stat-lbl";
    l.textContent = lbl;
    const v = document.createElement("span");
    v.className = "urp-stat-val";
    v.textContent = val;
    urpResultStatsEl.appendChild(l);
    urpResultStatsEl.appendChild(v);
  }
  urpResultScoreEl.textContent = card.stats;
  urpResultEl.classList.remove("hidden", "is-good", "is-fine");
  urpNextBtn.hidden = true;
  urpRetryBtn.textContent = "Play again";
  urpToShelfBtn.textContent = "Back to Arcade";
}

function beginUrpTower(): void {
  urpStopTimer();
  urpClearDepartTimer();
  urpPaused = false;
  urpTimerSpent = 0;
  urpState = startUrpTower();
  urpRoot.classList.add("urp-tower");
  urpRoot.classList.remove("urp-danger");
  urpSignEl.textContent = URP_TOWER_BLURB;
  const title = document.getElementById("urp-title");
  if (title) title.textContent = URP_TOWER_TITLE;
  urpShelfEl.classList.add("hidden");
  urpShelfCardsEl.replaceChildren();
  urpCampaignTotalsEl.textContent = "";
  urpPlayEl.classList.remove("hidden");
  urpBackShelfBtn.hidden = true;
  urpOrbitBtn.hidden = true;
  urpHintBtn.hidden = true;
  urpHintPipsEl.hidden = true;
  urpAreasEl.hidden = true;
  urpNextBtn.hidden = true;
  urpPromoteEl.classList.add("hidden");
  urpHatchEl?.setAttribute("aria-label", "Hatch, the origin");
  hideUrpResult();
  renderUrp();
  layoutUrpPads();
  if (!urpPadRo) {
    urpPadRo = new ResizeObserver(() => layoutUrpPads());
    urpPadRo.observe(urpFieldEl());
  }
}

function renderUrp(): void {
  if (!urpState) return;
  const playing = urpState.phase === "playing";
  const occ = new Set(urpState.occupied);
  urpOrbitsEl.textContent = formatUrpTowerMeter(urpState);
  urpScenarioTagEl.textContent = "Control tower";
  urpRenderHud();
  urpPadsEl.replaceChildren();
  for (let i = 0; i < urpState.padCount; i++) {
    const occupied = occ.has(i);
    const isCorrectHint = urpState.correctIndex === i;
    const parked = urpState.lastParked === i;
    const departing = urpState.pendingDeparture === i;
    const el = document.createElement(occupied || !playing ? "div" : "button");
    if (!occupied && playing) (el as HTMLButtonElement).type = "button";
    el.className = "urp-pad" + (occupied ? " is-occupied" : " is-empty");
    if (parked && occupied) el.classList.add("is-good", "urp-just-landed");
    if (isCorrectHint) el.classList.add("urp-correct-hint");
    if (departing) el.classList.add("urp-departing");
    el.dataset.index = String(i);
    const place = i === 0 ? "Hatch pad" : `Pad ${i + 1}`;
    el.setAttribute("aria-label", occupied ? `${place}, rocket parked` : place);
    if (occupied) {
      const color = URP_ROCKET_COLORS[i % URP_ROCKET_COLORS.length]!;
      el.innerHTML = urpRocketSvg(color);
    } else {
      el.innerHTML = urpGhostRocketSvg();
      if (playing) el.addEventListener("click", () => urpAssign(i));
    }
    urpPadsEl.appendChild(el);
  }
  urpSetStatus(formatUrpTowerStatus(urpState));

  if (urpState.phase === "promoting") {
    urpStopTimer();
    const nextStage = URP_STAGES[urpState.stageIndex + 1];
    urpPromoteTitleEl.textContent = nextStage
      ? `Stage ${nextStage.id}: ${nextStage.name}`
      : "All stages complete!";
    urpPromoteSubEl.textContent = nextStage
      ? urpStageHint(urpState.stageIndex + 1)
      : "You finished every stage.";
    urpPromoteEl.classList.remove("hidden");
  } else {
    urpPromoteEl.classList.add("hidden");
  }

  urpSyncPause();
  if (urpState.pendingDeparture !== null) {
    urpStopTimer();
    urpArmDepart();
  }

  if (urpState.phase === "over") {
    showUrpResult(urpState);
  } else {
    hideUrpResult();
  }

  if (urpState.clearances <= 2 && urpState.clearances > 0 && urpState.note === "wrong") {
    urpRoot.classList.add("urp-danger");
    setTimeout(() => urpRoot.classList.remove("urp-danger"), 600);
  }

  layoutUrpPads();
}

function urpAssign(index: number): void {
  if (!urpState || urpState.phase !== "playing" || urpPaused) return;
  const result = assignUrpTower(urpState, index);
  urpState = result.state;
  if (result.sfx === "ok") cue("urpOk", "tap");
  else if (result.sfx === "bad" || result.sfx === "over") cue("urpBad", "bad");
  else if (result.sfx === "bar") cue("claim", "claim");
  else if (result.sfx === "promote") cue("puzzleSolve", "win");
  if (result.accepted && result.sfx === "ok") urpStartTimer();
  else if (result.sfx === "bar" || result.sfx === "promote") urpStopTimer();
  renderUrp();
  if (result.accepted && result.sfx !== "bad" && result.sfx !== "over") {
    urpShowPop(index, urpState.lastPoints);
  }
}

function urpShowPop(padIndex: number, points: number): void {
  if (points <= 0) return;
  const pad = urpPadsEl.querySelector<HTMLElement>(`.urp-pad[data-index="${padIndex}"]`);
  if (!pad) return;
  const pop = document.createElement("span");
  pop.className = "urp-pop";
  pop.textContent = `+${points}`;
  pad.style.position = "absolute";
  pad.appendChild(pop);
  pop.addEventListener("animationend", () => pop.remove());
}

function openUrp(): void {
  urpRoot.classList.remove("hidden");
  urpRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  beginUrpTower();
}

function closeUrp(): void {
  urpStopTimer();
  urpClearDepartTimer();
  urpPaused = false;
  urpTimerSpent = 0;
  urpRoot.classList.add("hidden");
  urpRoot.setAttribute("aria-hidden", "true");
  urpState = null;
  hideUrpResult();
  noteArcadeSessionExit();
  clearHandbookOpenIfIdle();
}


function eacChoose(side: CompareSide): void {
  if (!eacState || eacState.phase !== "playing") return;
  eacState = applyCompareChoice(eacState, side);
  // Drop sticky focus highlight so the next round doesn't look pre-selected (#85)
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  renderEac();
}

function eacHint(): void {
  if (!eacState || eacState.phase !== "playing") return;
  eacState = useCompareHint(eacState);
  renderEac();
}

function eacReset(): void {
  eacState = resetCompareDrill();
  renderEac();
  eacLeftBtn.focus();
}


function eacPlayAgain(): void {
  eacState = playAgainCompareDrill();
  renderEac();
  eacLeftBtn.focus();
}

/** —— Bot Evolution (#203 / #247 / #249) —— */
let botEvoState: BotState | null = null;
let botEvoTimer: number | null = null;
let botEvoMorphTimer: number | null = null;
let botEvoRecycleTimer: number | null = null;
let botEvoPaused = false;
/** Clerk card up before first drop of this N (Begin / Continue). */
let botEvoAwaitingStageAck = false;
let botEvoAckedN: BotStage | null = null;
let botEvoMorphSig = "";
let botEvoRecyclePending: RecycledBot[] = [];
let botEvoRecycleFlying = false;
let botEvoBarView = { level: 1, segments: 0, boxes: 0, quota: 3 };
const BOTEVO_COMBINE_MS = 280;
/** #369 beat 3: hold the cleared cluster until the queue arm is mostly out. */
const BOTEVO_FLY_START_MS = BOTEVO_COMBINE_MS + 320;
const BOTEVO_FLY_MS = 400;
const BOTEVO_MORPH_MS = BOTEVO_FLY_START_MS + BOTEVO_FLY_MS;
/** CSS twin of .botevo-fly (~280ms ease-out); muted recycle must not outshine the save bar. */
const BOTEVO_RECYCLE_MS = 280;
const BOTEVO_RECYCLE_STAGGER_MS = 40;
const BOTEVO_JOIN_DIRS: Array<[number, string]> = [
  [DIR_N, "n"],
  [DIR_E, "e"],
  [DIR_S, "s"],
  [DIR_W, "w"],
];
let botEvoPrevOcc = new Set<string>();
let botEvoPrevJoins = new Set<string>();
let botEvoFaceHosts: FaceHost[] = [];
const botEvoFaces = new BotEvoFaceDirector({
  getPaused: () => botEvoPaused,
  getActive: () =>
    isBotEvoOpen() &&
    !!botEvoState &&
    botEvoState.phase !== "lost" &&
    !botEvoAwaitingStageAck &&
    botEvoIntroEl.classList.contains("hidden"),
});

function isBotEvoOpen(): boolean {
  return !botEvoRoot.classList.contains("hidden");
}

function botEvoStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function hideBotEvoResumeGate(): void {
  botEvoResumeEl.classList.add("hidden");
}

/** Last visit on this device. Does not clear the save. */
function persistBotEvo(): void {
  if (!botEvoState) return;
  writeBotEvoSave(botEvoStorage(), {
    v: 1,
    state: botEvoState,
    paused: botEvoPaused,
    awaitingStageAck: botEvoAwaitingStageAck,
    ackedN: botEvoAckedN,
  });
}

function showBotEvoResumeGate(): void {
  clearBotEvoTimer();
  clearBotEvoMorphTimer();
  clearBotEvoRecycleTimer();
  botEvoFaces.stop();
  botEvoState = null;
  clearBotEvoGrow(botEvoGrow);
  botEvoPaused = false;
  botEvoAwaitingStageAck = false;
  botEvoAckedN = null;
  botEvoResumeLineEl.textContent = BOTEVO_RESUME_LINE;
  botEvoKeepBtn.textContent = BOTEVO_KEEP_GOING;
  botEvoStartOverBtn.textContent = BOTEVO_START_OVER;
  botEvoResumeEl.classList.remove("hidden");
  botEvoIntroEl.classList.add("hidden");
  botEvoTableEl.classList.add("hidden");
}

function seedBotEvoVisualFromState(): void {
  botEvoPrevOcc = new Set();
  botEvoPrevJoins = new Set();
  if (!botEvoState) return;
  botEvoBarView = {
    level: botEvoState.level,
    segments: botEvoState.segments,
    boxes: botEvoState.boxes,
    quota: quotaForState(botEvoState),
  };
  for (let r = 0; r < BOT_ROWS; r++) {
    for (let c = 0; c < botEvoState.n; c++) {
      if (botEvoState.grid[r]?.[c]) botEvoPrevOcc.add(`${r},${c}`);
    }
  }
  botEvoPrevJoins = joinKeysFor(botEvoState.grid);
}

function resumeBotEvo(save: BotEvoSave): void {
  clearBotEvoTimer();
  clearBotEvoMorphTimer();
  clearBotEvoRecycleTimer();
  botEvoFaces.stop();
  botEvoPaused = save.paused && save.state.phase !== "lost";
  botEvoAwaitingStageAck =
    save.awaitingStageAck && save.state.phase !== "lost";
  botEvoAckedN = save.ackedN;
  botEvoMorphSig = "";
  botEvoRecyclePending = [];
  botEvoRecycleFlying = false;
  botEvoFxEl.replaceChildren();
  botEvoState = save.state;
  clearBotEvoGrow(botEvoGrow);
  hideBotEvoResumeGate();
  if (botEvoState.phase === "lost") {
    botEvoPaused = false;
    botEvoAwaitingStageAck = false;
    botEvoAckedN = botEvoState.n;
    botEvoIntroEl.classList.add("hidden");
    botEvoTableEl.classList.remove("hidden");
    seedBotEvoVisualFromState();
    renderBotEvo();
    return;
  }
  if (botEvoAwaitingStageAck) {
    showBotEvoStageCard(botEvoState.n, botEvoAckedN !== null);
    return;
  }
  botEvoIntroEl.classList.add("hidden");
  botEvoTableEl.classList.remove("hidden");
  seedBotEvoVisualFromState();
  renderBotEvo();
  botEvoFaces.start();
  if (!botEvoPaused) armBotEvoTimer();
  botEvoDropBtn.focus();
}

function startOverBotEvo(): void {
  clearBotEvoSave(botEvoStorage());
  startBotEvoPlay();
}

function clearBotEvoTimer(): void {
  if (botEvoTimer !== null) {
    window.clearTimeout(botEvoTimer);
    botEvoTimer = null;
  }
}

function clearBotEvoMorphTimer(): void {
  if (botEvoMorphTimer !== null) {
    window.clearTimeout(botEvoMorphTimer);
    botEvoMorphTimer = null;
  }
}

function clearBotEvoRecycleTimer(): void {
  if (botEvoRecycleTimer !== null) {
    window.clearTimeout(botEvoRecycleTimer);
    botEvoRecycleTimer = null;
  }
}

function armBotEvoTimer(pauseMs?: number): void {
  clearBotEvoTimer();
  if (botEvoPaused || botEvoAwaitingStageAck) return;
  if (!botEvoState || botEvoState.phase !== "falling") return;
  const wait =
    pauseMs ??
    gravityMs(botEvoState.n, botEvoState.barsCompletedThisStage);
  botEvoTimer = window.setTimeout(() => {
    if (botEvoPaused || !botEvoState || botEvoState.phase !== "falling") {
      clearBotEvoTimer();
      return;
    }
    botEvoState = tick(botEvoState);
    renderBotEvo();
    afterBotEvoLand();
  }, wait);
}

function flyMorphToBar(keys: string[]): void {
  botEvoFxEl.replaceChildren();
  if (!keys.length || !botEvoState) return;
  const quota = quotaForState(botEvoState);
  const filled = Math.max(1, Math.min(quota, botEvoState.segments || quota));
  const box = botEvoSaveTrackEl.children[filled - 1] as HTMLElement | undefined;
  const bar = (box ?? botEvoBarEl).getBoundingClientRect();
  const targetX = bar.left + bar.width / 2;
  const targetY = bar.top + bar.height / 2;
  const rects: DOMRect[] = [];
  for (const k of keys) {
    const [rs, cs] = k.split(",");
    const cell = botEvoGridEl.querySelector(
      `[data-r="${rs}"][data-c="${cs}"]`,
    );
    if (cell) rects.push(cell.getBoundingClientRect());
  }
  if (!rects.length) return;
  const cx = rects.reduce((n, r) => n + r.left + r.width / 2, 0) / rects.length;
  const cy = rects.reduce((n, r) => n + r.top + r.height / 2, 0) / rects.length;
  for (const rect of rects) {
    const el = document.createElement("span");
    el.className = "botevo-fly";
    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.width = `${rect.width * 0.76}px`;
    el.style.height = `${rect.height * 0.76}px`;
    el.style.marginLeft = `${rect.width * 0.12}px`;
    el.style.marginTop = `${rect.height * 0.12}px`;
    botEvoFxEl.appendChild(el);
    const toCx = cx - (rect.left + rect.width / 2);
    const toCy = cy - (rect.top + rect.height / 2);
    const toBarX = targetX - (rect.left + rect.width / 2);
    const toBarY = targetY - (rect.top + rect.height / 2);
    requestAnimationFrame(() => {
      el.style.transform = `translate(${toCx}px, ${toCy}px) scale(0.72)`;
    });
    window.setTimeout(() => {
      el.style.transition = `transform ${BOTEVO_FLY_MS}ms ease-in, opacity ${BOTEVO_FLY_MS}ms linear`;
      el.style.transform = `translate(${toBarX}px, ${toBarY}px) scale(0.16)`;
      el.style.opacity = "0";
    }, BOTEVO_FLY_START_MS);
  }
}

const BOTEVO_UPGRADE_MS = 520;
let botEvoUpgradeTimer: number | null = null;

const botEvoGrow = newBotEvoGrowState();

function clearBotEvoFallingUpgrade(): void {
  botEvoGrow.falling = null;
  botEvoGrow.ringFalling = null;
  botEvoGridEl
    .querySelectorAll(".botevo-cell.is-upgraded")
    .forEach((el) => el.classList.remove("is-upgraded"));
}

const BOTEVO_ARM_NAMES: [number, string][] = [
  [DIR_N, "N"],
  [DIR_E, "E"],
  [DIR_S, "S"],
  [DIR_W, "W"],
];

/** First set socket direction name of a mask ("" when empty). */
function botEvoMaskDir(mask: number): string {
  for (const [bit, name] of BOTEVO_ARM_NAMES) if (mask & bit) return name;
  return "";
}

/**
 * Mark only the newly added connector arms inside `root` so CSS grows them
 * out of the body (#365). `delayMs` is the animation-delay: positive before
 * impact (arm held at scale 0), negative when resuming a rebuild mid-sprout.
 * Also arms the recoil (opposite the arm), the face blink and, for queue
 * slots, a socket glow overlay that stays legible above mosaic pixels.
 */
function growBotEvoArms(
  root: Element | null,
  mask: number,
  delayMs?: number,
): void {
  if (!root || !mask) return;
  const delay = delayMs !== undefined ? `${delayMs}ms` : "";
  for (const [bit, name] of BOTEVO_ARM_NAMES) {
    if ((mask & bit) === 0) continue;
    const arm = root.querySelector<SVGElement>(
      `.botevo-arm[data-dir="${name}"]`,
    );
    if (!arm) continue;
    arm.classList.add("is-growing");
    if (delay) arm.style.animationDelay = delay;
  }
  if (botEvoReducedMotion()) return;
  const dir = botEvoMaskDir(mask);
  const bot = root.querySelector<HTMLElement>(".botevo-bot");
  if (bot && !bot.dataset.recoil) {
    bot.dataset.recoil = dir;
    if (delay) bot.style.setProperty("--botevo-recoil-delay", delay);
  }
  const face = root.querySelector<HTMLElement>(".botevo-face");
  if (face) {
    face.classList.add("is-excite");
    face.style.setProperty("--botevo-excite-ms", "260ms");
    if (delay) face.style.animationDelay = delay;
  }
  if (
    root.classList.contains("botevo-queue-egg") &&
    !root.querySelector(".botevo-socket-glow")
  ) {
    const glow = document.createElement("span");
    glow.className = "botevo-socket-glow";
    glow.dataset.dir = dir;
    if (delay) glow.style.animationDelay = delay;
    root.appendChild(glow);
  }
}

function botEvoReducedMotion(): boolean {
  return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Viewport point where the arm for `mask` leaves the bot inside `el`. */
function botEvoSocketPoint(
  el: Element,
  mask: number,
): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const reach = Math.min(r.width, r.height) * 0.33;
  switch (botEvoMaskDir(mask)) {
    case "N":
      return { x: cx, y: cy - reach };
    case "S":
      return { x: cx, y: cy + reach };
    case "E":
      return { x: cx + reach, y: cy };
    case "W":
      return { x: cx - reach, y: cy };
    default:
      return { x: cx, y: cy };
  }
}

function botEvoImpactBurst(x: number, y: number): void {
  const puff = document.createElement("span");
  puff.className = "botevo-burst";
  puff.style.left = `${x}px`;
  puff.style.top = `${y}px`;
  document.body.appendChild(puff);
  window.setTimeout(() => puff.remove(), 420);
}

/**
 * Beat 2 (t = impact): light the targets that are still calm. Re-reads the
 * live DOM and the grow state (not stale indices) so rebuilds and queue
 * promotion during the 240 ms arc still land on the right bot.
 */
function applyBotEvoImpact(): void {
  if (!botEvoState) return;
  const now = performance.now();
  let hit = false;
  const slotEls = Array.from(
    botEvoQueueEl.querySelectorAll<HTMLElement>(".botevo-queue-egg"),
  );
  for (const [i, e] of botEvoGrow.ringQueue) {
    const el = slotEls[i];
    if (!el || !botEvoRingActive(e, now) || el.classList.contains("is-upgraded")) {
      continue;
    }
    el.classList.add("is-upgraded");
    const p = botEvoSocketPoint(el, botEvoGrow.queue.get(i)?.mask ?? 0);
    botEvoImpactBurst(p.x, p.y);
    hit = true;
  }
  const rf = botEvoGrow.ringFalling;
  if (rf && rf.seq === botEvoState.spawnSeq && botEvoRingActive(rf, now)) {
    const fel = botEvoGridEl.querySelector<HTMLElement>(".botevo-cell.is-falling");
    if (fel && !fel.classList.contains("is-upgraded")) {
      fel.classList.add("is-upgraded");
      const fg = botEvoGrow.falling;
      const p = botEvoSocketPoint(fel, fg && fg.seq === rf.seq ? fg.mask : 0);
      botEvoImpactBurst(p.x, p.y);
      hit = true;
    }
  }
  if (hit) cue("botUpgrade");
}

/** Quadratic Bezier point. */
function botEvoBezier(
  a: { x: number; y: number },
  c: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

/** Beat 1: curved, trailed spark from `src` to `dst`, then rebound to the bar. */
function launchBotEvoSpark(
  src: { x: number; y: number },
  dst: { x: number; y: number },
  bar: DOMRect,
): void {
  const mkDot = (cls: string, opacity: number): HTMLElement => {
    const el = document.createElement("span");
    el.className = cls;
    el.style.left = `${src.x}px`;
    el.style.top = `${src.y}px`;
    el.style.opacity = String(opacity);
    document.body.appendChild(el);
    return el;
  };
  const trail = [0.55, 0.32, 0.16].map((o) => mkDot("botevo-spark is-trail", o));
  const spark = mkDot("botevo-spark", 1);
  const dx = dst.x - src.x;
  const dy = dst.y - src.y;
  const ctrl = {
    x: (src.x + dst.x) / 2 - dy * 0.3,
    y: (src.y + dst.y) / 2 + dx * 0.3,
  };
  const t0 = performance.now();
  const place = (el: HTMLElement, t: number): void => {
    const p = botEvoBezier(src, ctrl, dst, Math.max(0, t));
    el.style.transform = `translate(${p.x - src.x}px, ${p.y - src.y}px)`;
  };
  const ease = (t: number): number => 1 - (1 - t) * (1 - t) * 0.6 - 0.4 * (1 - t);
  const step = (): void => {
    const t = Math.min(1, (performance.now() - t0) / BOTEVO_IMPACT_MS);
    place(spark, ease(t));
    trail.forEach((el, k) => place(el, ease(t) - (k + 1) * 0.09));
    if (t < 1) {
      requestAnimationFrame(step);
      return;
    }
    trail.forEach((el) => el.remove());
    const half = BOTEVO_UPGRADE_MS / 2;
    spark.style.transition = `transform ${half}ms ease-in, opacity ${half}ms linear`;
    spark.style.transform = `translate(${bar.left + bar.width / 2 - src.x}px, ${bar.top + bar.height / 2 - src.y}px) scale(0.5)`;
    spark.style.opacity = "0";
  };
  requestAnimationFrame(step);
}

/**
 * Queue upgrade FX (#363, #369): spark arcs from the cleared bots to the exact
 * socket (beat 1, target calm), then at impact a burst, staging pop, hot-metal
 * arm sprout, recoil, blink and audio (beat 2). Purely visual, never blocks
 * input or gravity. Reduced motion: static highlight, full arm, no motion.
 */
function playBotEvoUpgradeFx(
  keys: string[],
  slots: number[],
  slotArms: Record<number, number> = {},
): void {
  if (!slots.length) return;
  const slotEls = Array.from(
    botEvoQueueEl.querySelectorAll<HTMLElement>(".botevo-queue-egg"),
  );
  const targets = slots
    .map((i) => slotEls[i])
    .filter((el): el is HTMLElement => !!el);
  const t0 = performance.now();
  const track = !botEvoReducedMotion();
  if (!track) {
    for (const el of targets) el.classList.add("is-upgraded");
    cue("botUpgrade");
  } else {
    slots.forEach((i) => {
      // Arm held at scale 0 (positive delay) until impact; nothing else shows.
      growBotEvoArms(slotEls[i] ?? null, slotArms[i] ?? 0, BOTEVO_IMPACT_MS);
      startBotEvoQueueGrow(botEvoGrow, i, slotArms[i] ?? 0, t0);
      startBotEvoQueueRing(botEvoGrow, i, t0);
    });
    window.setTimeout(applyBotEvoImpact, BOTEVO_IMPACT_MS);
  }
  if (botEvoUpgradeTimer !== null) window.clearTimeout(botEvoUpgradeTimer);
  botEvoUpgradeTimer = window.setTimeout(() => {
    botEvoUpgradeTimer = null;
    botEvoQueueEl
      .querySelectorAll(".is-upgraded")
      .forEach((el) => el.classList.remove("is-upgraded"));
    botEvoGrow.ringQueue.clear();
    clearBotEvoFallingUpgrade();
    document.querySelectorAll(".botevo-spark, .botevo-burst").forEach((el) => el.remove());
  }, (track ? BOTEVO_RING_TOTAL_MS : BOTEVO_UPGRADE_MS) + 80);
  if (!track) return;
  const cells: DOMRect[] = [];
  for (const k of keys) {
    const [rs, cs] = k.split(",");
    const cell = botEvoGridEl.querySelector(`[data-r="${rs}"][data-c="${cs}"]`);
    if (cell) cells.push(cell.getBoundingClientRect());
  }
  if (!cells.length) return;
  const src = {
    x: cells.reduce((n, r) => n + r.left + r.width / 2, 0) / cells.length,
    y: cells.reduce((n, r) => n + r.top + r.height / 2, 0) / cells.length,
  };
  const bar = botEvoBarEl.getBoundingClientRect();
  slots.forEach((i) => {
    const el = slotEls[i];
    if (el) launchBotEvoSpark(src, botEvoSocketPoint(el, slotArms[i] ?? 0), bar);
  });
}

function finishBotEvoRecycle(): void {
  botEvoRecycleTimer = null;
  botEvoRecycleFlying = false;
  botEvoRecyclePending = [];
  botEvoFxEl.replaceChildren();
  if (!botEvoState || botEvoState.phase === "lost") return;
  botEvoState = clearJustRecycled(botEvoState);
  renderBotEvo();
}

function flyRecycleToQueue(items: RecycledBot[]): void {
  if (!items.length || !botEvoState) return;
  botEvoRecycleFlying = true;
  // Ensure six slot shells exist so we can target rects while content is deferred.
  renderBotEvo();
  const slots = botEvoQueueEl.querySelectorAll<HTMLElement>(".botevo-queue-egg");
  items.forEach((item, i) => {
    const slotIndex = i + 1;
    const slot = slots[slotIndex];
    const cell = botEvoGridEl.querySelector(
      `[data-r="${BOT_ROWS - 1}"][data-c="${item.col}"]`,
    );
    if (!slot || !cell) return;
    const from = cell.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const el = document.createElement("span");
    el.className = "botevo-fly is-recycle";
    el.style.left = `${from.left}px`;
    el.style.top = `${from.top}px`;
    el.style.width = `${from.width * 0.76}px`;
    el.style.height = `${from.height * 0.76}px`;
    el.style.marginLeft = `${from.width * 0.12}px`;
    el.style.marginTop = `${from.height * 0.12}px`;
    // Inline SVG (not <img>) so CSS can grow the new arm (#365).
    const sprite = document.createElement("span");
    sprite.className = "botevo-sprite";
    sprite.setAttribute("aria-hidden", "true");
    const grows = !!item.upgradedTo && !!item.upgradedDir;
    sprite.innerHTML = eggTokenSvg(
      grows ? item.upgradedTo! : item.piece,
      grows ? item.upgradedDir : 0,
    );
    el.appendChild(sprite);
    botEvoFxEl.appendChild(el);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const delay = i * BOTEVO_RECYCLE_STAGGER_MS;
    if (item.upgradedTo) {
      // The new arm grows out of the body during the flight (#363, #365).
      window.setTimeout(
        () => el.classList.add("is-upgrading"),
        delay + BOTEVO_RECYCLE_MS / 2,
      );
    }
    window.setTimeout(() => {
      requestAnimationFrame(() => {
        el.style.transform = `translate(${dx}px, ${dy}px) scale(0.92)`;
      });
    }, delay);
  });
  const total =
    BOTEVO_RECYCLE_MS +
    Math.max(0, items.length - 1) * BOTEVO_RECYCLE_STAGGER_MS +
    40;
  clearBotEvoRecycleTimer();
  botEvoRecycleTimer = window.setTimeout(() => finishBotEvoRecycle(), total);
}

function maybeStartBotEvoRecycle(): void {
  if (!botEvoRecyclePending.length || botEvoRecycleFlying) return;
  if (botEvoMorphTimer !== null) return;
  const items = botEvoRecyclePending.slice();
  flyRecycleToQueue(items);
}

function finishBotEvoMorph(): void {
  botEvoMorphTimer = null;
  botEvoMorphSig = "";
  botEvoFxEl.replaceChildren();
  if (!botEvoState || botEvoState.phase === "lost") return;
  const falling = botEvoState.phase === "falling";
  botEvoState = resumeAfterMorph(botEvoState);
  renderBotEvo();
  if (maybePauseForStage()) return;
  if (!falling) armBotEvoTimer();
  // Promotion mid-morph: finish save-bar fly, then muted recycle wave.
  maybeStartBotEvoRecycle();
}

function afterBotEvoLand(): void {
  if (!botEvoState) return;
  if (botEvoState.justRecycled.length) {
    botEvoRecyclePending = botEvoState.justRecycled.map((r) => ({ ...r }));
  }
  const sig = botEvoState.justMorphed.slice().sort().join(",");
  if (sig && sig !== botEvoMorphSig) {
    botEvoMorphSig = sig;
    // Recycled slots get their own fly-in FX; the rest came from this clear.
    const recycledN = Math.min(botEvoState.justRecycled.length, BOT_QUEUE - 1);
    const clearSlots = botEvoState.justUpgraded.filter(
      (i) => i < 1 || i > recycledN,
    );
    cue("botEvolve", "claim");
    flyMorphToBar(botEvoState.justMorphed);
    playBotEvoUpgradeFx(
      botEvoState.justMorphed,
      clearSlots,
      botEvoState.justUpgradedArms,
    );
    clearBotEvoMorphTimer();
    botEvoMorphTimer = window.setTimeout(() => finishBotEvoMorph(), BOTEVO_MORPH_MS);
  } else {
    if (maybePauseForStage()) return;
    maybeStartBotEvoRecycle();
  }
  if (botEvoState.phase === "falling") armBotEvoTimer();
}

/** Keep mosaic CSS spin in phase across queue rebuilds. */
let botevoMosaicOriginMs = 0;
const BOTEVO_MOSAIC_SPIN_MS = 12000;

function queueMosaicDelay(): string {
  if (!botevoMosaicOriginMs) botevoMosaicOriginMs = performance.now();
  const t = (performance.now() - botevoMosaicOriginMs) % BOTEVO_MOSAIC_SPIN_MS;
  return `-${t}ms`;
}

/**
 * Nested scale + counter-rotate so the egg stays upright while the
 * N×N pixel grid spins (#230). Pointer-events stay off the wrappers.
 */
function wrapQueueMosaic(
  slot: HTMLElement,
  spin: QueueMosaicSpin | null,
): HTMLElement {
  const up = document.createElement("span");
  up.className = "botevo-mosaic-up";
  const down = document.createElement("span");
  down.className = "botevo-mosaic-down";
  const inner = document.createElement("span");
  inner.className = "botevo-mosaic-spin";
  const delay = queueMosaicDelay();
  up.style.animationDelay = delay;
  inner.style.animationDelay = delay;
  if (spin) {
    up.dataset.mosaicSpin = spin;
    inner.dataset.mosaicSpin = spin;
  }
  down.appendChild(inner);
  up.appendChild(down);
  slot.appendChild(up);
  return inner;
}

/** Returns the face overlay element for the idle director. */
function appendBotSprite(host: HTMLElement, piece: PieceId): HTMLElement {
  const kind = connectorKind(piece);
  const wrap = document.createElement("span");
  wrap.className = `botevo-bot is-${kind}`;
  wrap.style.setProperty("--botevo-shell", SHELL_FILL[kind]);
  wrap.setAttribute("aria-hidden", "true");
  const sprite = document.createElement("span");
  sprite.className = "botevo-sprite";
  sprite.innerHTML = eggTokenSvg(piece);
  wrap.appendChild(sprite);
  const face = appendBotFace(wrap, piece);
  host.appendChild(wrap);
  return face;
}

function appendJoins(
  host: HTMLElement,
  mask: number,
  snap: Set<string>,
  keyPrefix: string,
): void {
  if (!mask) return;
  for (const [bit, name] of BOTEVO_JOIN_DIRS) {
    if ((mask & bit) === 0) continue;
    const join = document.createElement("span");
    join.className = `botevo-join ${name}`;
    if (snap.has(`${keyPrefix},${name}`)) join.classList.add("is-snap");
    host.appendChild(join);
  }
}

function joinKeysFor(grid: BotGrid): Set<string> {
  const keys = new Set<string>();
  const cols = grid[0]?.length ?? 0;
  for (let r = 0; r < BOT_ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      const mask = socketJoins(grid, r, c);
      if (!mask) continue;
      for (const [bit, name] of BOTEVO_JOIN_DIRS) {
        if (mask & bit) keys.add(`${r},${c},${name}`);
      }
    }
  }
  return keys;
}

function paintBotEvoSave(quota: number, filled: number, animate: boolean): void {
  botEvoBarEl.setAttribute("aria-label", BOTEVO_SAVE_ARIA);
  botEvoBarEl.setAttribute("aria-valuemax", String(quota));
  botEvoBarEl.setAttribute("aria-valuenow", String(filled));
  const needRebuild = botEvoSaveTrackEl.childElementCount !== quota;
  if (needRebuild) {
    botEvoSaveTrackEl.replaceChildren();
    for (let i = 0; i < quota; i++) {
      const box = document.createElement("span");
      box.className = "botevo-save-box";
      botEvoSaveTrackEl.appendChild(box);
    }
  }
  const boxes = [...botEvoSaveTrackEl.children] as HTMLElement[];
  if (!animate) {
    for (const box of boxes) box.style.transition = "none";
  }
  boxes.forEach((box, i) => {
    box.classList.toggle("is-filled", i < filled);
  });
  if (!animate) {
    void botEvoSaveTrackEl.offsetWidth;
    for (const box of boxes) box.style.transition = "";
  }
}

function renderBotEvoBar(): void {
  if (!botEvoState) return;
  const s = botEvoState;
  const prev = botEvoBarView;
  const quota = quotaForState(s);
  if (s.level > prev.level) {
    paintBotEvoSave(prev.quota, prev.quota, true);
    window.setTimeout(() => {
      if (!botEvoState) return;
      paintBotEvoSave(
        quotaForState(botEvoState),
        botEvoState.segments,
        false,
      );
    }, BOTEVO_MORPH_MS);
  } else {
    paintBotEvoSave(quota, s.segments, s.boxes > prev.boxes);
  }
  botEvoBarView = {
    level: s.level,
    segments: s.segments,
    boxes: s.boxes,
    quota,
  };
}

function renderBotEvo(): void {
  if (!botEvoState) return;
  const lost = botEvoState.phase === "lost";
  botEvoStatusEl.textContent = lost ? "—" : connectLabel(botEvoState.n);
  botEvoHintEl.textContent = playHint(botEvoState.n);
  botEvoScoreEl.textContent =
    botEvoState.boxes === 1 ? "1 join" : `${botEvoState.boxes} joins`;
  renderBotEvoBar();
  botEvoPlayEl.classList.toggle("hidden", lost);
  botEvoEndEl.classList.toggle("hidden", !lost);
  botEvoPausedEl.classList.toggle("hidden", lost || !botEvoPaused);
  botEvoPauseBtn.disabled = lost || botEvoAwaitingStageAck;
  botEvoPauseBtn.textContent = botEvoPaused ? "Resume" : "Pause";
  botEvoPauseBtn.setAttribute("aria-pressed", botEvoPaused ? "true" : "false");
  botEvoDropBtn.disabled = lost || botEvoPaused || botEvoAwaitingStageAck;
  if (lost) {
    botEvoEndTitle.textContent = runLevelLine(botEvoState);
  }

  const live = liveChainCells(botEvoState.grid);
  const morph = new Set(botEvoState.justMorphed);
  const occ = new Set<string>();
  const cols = botEvoState.n;
  botEvoGridEl.style.setProperty("--botevo-cols", String(cols));
  botEvoGridEl.style.setProperty("--botevo-rows", String(BOT_ROWS));
  for (let r = 0; r < BOT_ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      if (botEvoState.grid[r]![c]) occ.add(`${r},${c}`);
    }
  }
  const landedJoins = joinKeysFor(botEvoState.grid);
  const newJoins = new Set<string>();
  for (const k of landedJoins) if (!botEvoPrevJoins.has(k)) newJoins.add(k);
  if (newJoins.size > 0 && botEvoState.justMorphed.length === 0) {
    cue("botJoin", "tap");
  }
  const newLand = new Set<string>();
  for (const k of occ) if (!botEvoPrevOcc.has(k)) newLand.add(k);

  const growAfterAppend: [HTMLElement, number, number][] = [];
  const renderNow = performance.now();
  syncBotEvoGrow(botEvoGrow, botEvoState.spawnSeq, renderNow);
  botEvoFaceHosts = [];
  botEvoGridEl.replaceChildren();
  for (let r = 0; r < BOT_ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "botevo-cell";
      btn.dataset.r = String(r);
      btn.dataset.c = String(c);
      btn.setAttribute("role", "gridcell");
      const landed = botEvoState.grid[r]![c];
      const falling = fallingOccupies(botEvoState, r, c);
      const morphing = morph.has(`${r},${c}`);
      if (live.has(`${r},${c}`)) btn.classList.add("is-live");
      if (falling) btn.classList.add("is-falling");
      if (
        falling &&
        botEvoState.phase === "falling" &&
        botEvoGrow.ringFalling &&
        botEvoGrow.ringFalling.seq === botEvoState.spawnSeq &&
        botEvoRingActive(botEvoGrow.ringFalling, renderNow)
      ) {
        // Ring only after spark impact; kept through promotion, no re-pop.
        btn.classList.add("is-upgraded", "is-upgraded-restored");
      }
      const fg = botEvoGrow.falling;
      if (
        falling &&
        fg &&
        botEvoState.phase === "falling" &&
        fg.seq === botEvoState.spawnSeq &&
        botEvoGrowActive(fg, renderNow)
      ) {
        growAfterAppend.push([btn, fg.mask, fg.start]);
      }
      if (morphing) btn.classList.add("is-morph");
      if (newLand.has(`${r},${c}`)) btn.classList.add("is-land");
      if (landed) {
        const face = appendBotSprite(btn, landed);
        botEvoFaceHosts.push({
          key: `land:${r},${c}`,
          piece: landed,
          kind: "landed",
          row: r,
          col: c,
          face,
          morphing,
        });
        appendJoins(
          btn,
          socketJoins(botEvoState.grid, r, c),
          newJoins,
          `${r},${c}`,
        );
      } else if (falling && botEvoState.phase !== "morphing") {
        const face = appendBotSprite(btn, botEvoState.current);
        botEvoFaceHosts.push({
          key: `fall:${c}`,
          piece: botEvoState.current,
          kind: "falling",
          row: botEvoState.fallRow ?? 0,
          col: c,
          face,
          morphing: false,
        });
      }
      const label = morphing
        ? `Joining into a box ${r + 1},${c + 1}`
        : landed
          ? `Bot ${r + 1},${c + 1}`
          : falling
            ? `Falling bot column ${c + 1}`
            : `Column ${c + 1}`;
      btn.setAttribute("aria-label", lost ? `${label}, locked` : label);
      btn.disabled = lost;
      if (!lost) {
        const col = c;
        btn.addEventListener("click", () => {
          if (
            !botEvoState ||
            botEvoState.phase === "lost" ||
            botEvoPaused ||
            botEvoAwaitingStageAck
          ) {
            return;
          }
          botEvoState = aimColumn(botEvoState, col);
          renderBotEvo();
        });
      }
      for (const [el, mask, start] of growAfterAppend) {
        if (el === btn) {
          growBotEvoArms(btn, mask, botEvoGrowResumeDelay(start, renderNow));
        }
      }
      botEvoGridEl.appendChild(btn);
    }
  }
  botEvoPrevOcc = occ;
  botEvoPrevJoins = landedJoins;

  botEvoQueueEl.replaceChildren();
  const recycledCount = Math.max(
    botEvoState.justRecycled.length,
    botEvoRecyclePending.length,
  );
  const deferRecycleSprites =
    recycledCount > 0 || botEvoRecycleFlying;
  const sharpFlags = botEvoState.recycleSharp;
  botEvoState.queue.forEach((piece, index) => {
    const slot = document.createElement("div");
    slot.className = "botevo-queue-egg";
    slot.dataset.slot = String(index + 1);
    const pixel = queuePixelStrength(index, sharpFlags);
    const spin = queueMosaicSpin(index, pixel);
    if (pixel) slot.dataset.pixel = pixel;
    if (spin) slot.dataset.mosaicSpin = spin;
    if (sharpFlags[index]) slot.dataset.recycle = "1";
    const hideRecycled =
      deferRecycleSprites && index > 0 && index <= recycledCount;
    if (hideRecycled) {
      slot.classList.add("is-awaiting-recycle");
      slot.setAttribute("aria-label", `Next slot ${index + 1}`);
    } else {
      slot.setAttribute("aria-label", `Next ${piece}`);
      const host = pixel ? wrapQueueMosaic(slot, spin) : slot;
      const face = appendBotSprite(host, piece);
      botEvoFaceHosts.push({
        key: `queue:${index}`,
        piece,
        kind: "queue",
        row: -1,
        col: index,
        face,
        morphing: false,
      });
    }
    const qg = botEvoGrow.queue.get(index);
    const qr = botEvoGrow.ringQueue.get(index);
    if (!hideRecycled && botEvoRingActive(qr, renderNow)) {
      // After impact: resume the staging pop in place (never re-pop).
      slot.classList.add("is-upgraded");
      if (qr) {
        slot.style.animationDelay = `${botEvoRingResumeDelay(qr.start, renderNow)}ms`;
      }
    }
    if (!hideRecycled && qg && botEvoGrowActive(qg, renderNow)) {
      // Before impact this is a positive delay: arm held at 0, no ring/pop.
      growBotEvoArms(slot, qg.mask, botEvoGrowResumeDelay(qg.start, renderNow));
    }
    botEvoQueueEl.appendChild(slot);
  });

  botEvoFaces.syncHosts(botEvoFaceHosts);
  persistBotEvo();
}

function paintBotEvoStageCard(n: BotStage, isContinue: boolean): void {
  const teach = stageTeach(n, isContinue);
  botEvoCardTitleEl.textContent = teach.title;
  botEvoCardBodyEl.innerHTML = teach.bodyHtml;
  botEvoCardVisualEl.innerHTML =
    n === 3 ? connectDemoHtml() : boardGrowHtml(n) + joinRowHtml(n);
  botEvoBeginBtn.textContent = teach.action;
}

function showBotEvoStageCard(n: BotStage, isContinue: boolean): void {
  clearBotEvoTimer();
  botEvoFaces.stop();
  botEvoAwaitingStageAck = true;
  cue("botEvolve", "win");
  paintBotEvoStageCard(n, isContinue);
  hideBotEvoResumeGate();
  botEvoIntroEl.classList.remove("hidden");
  botEvoTableEl.classList.add("hidden");
  persistBotEvo();
  botEvoBeginBtn.focus();
}

function maybePauseForStage(): boolean {
  if (!botEvoState || botEvoState.phase === "lost") return false;
  if (botEvoAckedN === botEvoState.n) return false;
  showBotEvoStageCard(botEvoState.n, botEvoAckedN !== null);
  return true;
}

function dismissBotEvoStageCard(): void {
  if (!botEvoState) {
    startBotEvoPlay();
    return;
  }
  botEvoAckedN = botEvoState.n;
  botEvoAwaitingStageAck = false;
  botEvoIntroEl.classList.add("hidden");
  botEvoTableEl.classList.remove("hidden");
  renderBotEvo();
  botEvoFaces.start();
  if (!botEvoPaused) armBotEvoTimer();
  botEvoDropBtn.focus();
}

function showBotEvoIntro(): void {
  clearBotEvoTimer();
  clearBotEvoMorphTimer();
  clearBotEvoRecycleTimer();
  botEvoFaces.stop();
  botEvoPaused = false;
  botEvoAwaitingStageAck = true;
  botEvoAckedN = null;
  botEvoMorphSig = "";
  botEvoRecyclePending = [];
  botEvoRecycleFlying = false;
  botEvoState = null;
  clearBotEvoGrow(botEvoGrow);
  hideBotEvoResumeGate();
  paintBotEvoStageCard(3, false);
  botEvoIntroEl.classList.remove("hidden");
  botEvoTableEl.classList.add("hidden");
}

function startBotEvoPlay(): void {
  clearBotEvoTimer();
  clearBotEvoMorphTimer();
  clearBotEvoRecycleTimer();
  botEvoFaces.stop();
  botEvoPaused = false;
  botEvoAwaitingStageAck = false;
  botEvoMorphSig = "";
  botEvoRecyclePending = [];
  botEvoRecycleFlying = false;
  botEvoFxEl.replaceChildren();
  botEvoPrevOcc = new Set();
  botEvoPrevJoins = new Set();
  botEvoState = startBotEvo();
  clearBotEvoGrow(botEvoGrow);
  botEvoAckedN = botEvoState.n;
  botEvoBarView = { level: 1, segments: 0, boxes: 0, quota: 3 };
  hideBotEvoResumeGate();
  botEvoIntroEl.classList.add("hidden");
  botEvoTableEl.classList.remove("hidden");
  renderBotEvo();
  botEvoFaces.start();
  armBotEvoTimer();
  botEvoDropBtn.focus();
}

function openBotEvo(): void {
  const save = readBotEvoSave(botEvoStorage());
  if (save) showBotEvoResumeGate();
  else showBotEvoIntro(); // First open: Beat 1 card, Begin starts play (#363).
  botEvoRoot.classList.remove("hidden");
  botEvoRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  if (save) botEvoKeepBtn.focus();
}

function closeBotEvo(): void {
  persistBotEvo();
  clearBotEvoTimer();
  clearBotEvoMorphTimer();
  clearBotEvoRecycleTimer();
  botEvoFaces.stop();
  botEvoPaused = false;
  botEvoAwaitingStageAck = false;
  botEvoAckedN = null;
  botEvoMorphSig = "";
  botEvoRecyclePending = [];
  botEvoRecycleFlying = false;
  botEvoFxEl.replaceChildren();
  botEvoRoot.classList.add("hidden");
  botEvoRoot.setAttribute("aria-hidden", "true");
  botEvoState = null;
  clearBotEvoGrow(botEvoGrow);
  noteArcadeSessionExit();
  clearHandbookOpenIfIdle();
}

/** —— Backup fuel pipe routing (#77) —— */
let pipesState: PipeState | null = null;

function isPipesOpen(): boolean {
  return !pipesRoot.classList.contains("hidden");
}

function renderPipes(): void {
  if (!pipesState) return;
  const won = pipesState.phase === "won";
  const flow = flowFromTank(pipesState);
  pipesStatusEl.textContent = won ? "Fuel gets through" : "Tank to engine";
  pipesRotatesEl.textContent =
    pipesState.rotates === 1 ? "1 turn" : `${pipesState.rotates} turns`;
  pipesEndEl.classList.toggle("hidden", !won);
  if (won) {
    pipesEndBlurb.textContent = "Backup fuel reaches the engine.";
  }
  pipesGridEl.replaceChildren();
  for (let r = 0; r < PIPE_GRID; r++) {
    for (let c = 0; c < PIPE_GRID; c++) {
      const kind = cellKind(r, c, pipesState.tank, pipesState.engine);
      const mask = pipesState.tiles[r][c];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pipe-cell";
      btn.dataset.r = String(r);
      btn.dataset.c = String(c);
      if (kind === "tank") btn.classList.add("is-tank");
      if (kind === "engine") btn.classList.add("is-engine");
      if (flow.has(`${r},${c}`)) btn.classList.add("is-flow");
      const fixture = kind !== "pipe";
      btn.disabled = fixture || won;
      const label =
        kind === "tank"
          ? "Fuel tank"
          : kind === "engine"
            ? "Engine"
            : `Pipe ${r + 1},${c + 1}`;
      btn.setAttribute("aria-label", won ? `${label}, locked` : `${label}, tap to turn`);
      btn.setAttribute("role", "gridcell");
      const glyph = document.createElement("span");
      glyph.className = "pipe-glyph";
      glyph.setAttribute("aria-hidden", "true");
      const hub = document.createElement("span");
      hub.className = "pipe-hub";
      glyph.appendChild(hub);
      const arms: Array<[number, string]> = [
        [DIR_N, "n"],
        [DIR_E, "e"],
        [DIR_S, "s"],
        [DIR_W, "w"],
      ];
      for (const [bit, name] of arms) {
        if (mask & bit) {
          const arm = document.createElement("span");
          arm.className = `pipe-arm ${name}`;
          glyph.appendChild(arm);
        }
      }
      btn.appendChild(glyph);
      if (kind === "tank" || kind === "engine") {
        const badge = document.createElement("span");
        badge.className = "pipe-badge";
        badge.textContent = kind === "tank" ? "Tnk" : "Eng";
        btn.appendChild(badge);
      }
      if (!fixture && !won) {
        const rr = r;
        const cc = c;
        btn.addEventListener("click", () => {
          if (!pipesState || pipesState.phase !== "playing") return;
          pipesState = rotateTile(pipesState, rr, cc);
          cue(pipesState.phase === "won" ? "puzzleSolve" : "puzzleTap", pipesState.phase === "won" ? "win" : "tap");
          renderPipes();
        });
      }
      pipesGridEl.appendChild(btn);
    }
  }
}

function openPipes(): void {
  pipesState = startPipes();
  renderPipes();
  // Keep Lab under the drill so ✕ returns to the list, not the board.
  pipesRoot.classList.remove("hidden");
  pipesRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  const first = pipesGridEl.querySelector("button:not(:disabled)") as HTMLButtonElement | null;
  first?.focus();
}

function closePipes(): void {
  pipesRoot.classList.add("hidden");
  pipesRoot.setAttribute("aria-hidden", "true");
  pipesState = null;
  noteArcadeSessionExit();
  clearHandbookOpenIfIdle();
}

function botEvoPlayAgain(): void {
  clearBotEvoSave(botEvoStorage());
  showBotEvoIntro();
}

function botEvoDrop(): void {
  if (
    !botEvoState ||
    botEvoState.phase === "lost" ||
    botEvoPaused ||
    botEvoAwaitingStageAck
  ) {
    return;
  }
  botEvoState = hardDrop(botEvoState);
  cue("botDrop", "tap");
  renderBotEvo();
  afterBotEvoLand();
}

function toggleBotEvoPause(): void {
  if (!botEvoState || botEvoState.phase === "lost" || botEvoAwaitingStageAck) {
    return;
  }
  botEvoPaused = !botEvoPaused;
  if (botEvoPaused) clearBotEvoTimer();
  renderBotEvo();
  if (!botEvoPaused) armBotEvoTimer();
}

/** Lab-only face tuner when `?botevoTune=1` (#218). */
function mountBotEvoTunePanel(): void {
  const params = new URLSearchParams(window.location.search);
  if (params.get("botevoTune") !== "1") return;
  if (document.getElementById("botevo-tune")) return;

  const panel = document.createElement("aside");
  panel.id = "botevo-tune";
  panel.className = "botevo-tune";
  panel.innerHTML = `
    <h3>botevo face tune</h3>
    <label>minGapMs <input type="number" data-k="minGapMs" step="100" /></label>
    <label>maxGapMs <input type="number" data-k="maxGapMs" step="100" /></label>
    <label>blinkMs <input type="number" data-k="blinkMs" step="10" /></label>
    <label>lookMs <input type="number" data-k="lookMs" step="10" /></label>
    <label>blinkWeight <input type="number" data-k="blinkWeight" min="0" max="1" step="0.05" /></label>
    <label>queueExcitementRate <input type="number" data-k="queueExcitementRate" min="0.05" max="1" step="0.05" /></label>
    <label class="row"><input type="checkbox" data-k="exclusivePlayfield" /> exclusivePlayfield</label>
    <button type="button" data-act="apply">Apply</button>
    <button type="button" data-act="export">Export JSON</button>
    <pre data-out hidden></pre>
  `;
  document.body.appendChild(panel);

  const fill = (): void => {
    const t = botEvoFaces.tune;
    for (const input of panel.querySelectorAll<HTMLInputElement>("input[data-k]")) {
      const k = input.dataset.k as keyof typeof t;
      if (input.type === "checkbox") {
        input.checked = Boolean(t[k]);
      } else {
        input.value = String(t[k]);
      }
    }
  };
  fill();

  panel.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest("button[data-act]");
    if (!(btn instanceof HTMLButtonElement)) return;
    if (btn.dataset.act === "apply") {
      const partial: Record<string, number | boolean> = {};
      for (const input of panel.querySelectorAll<HTMLInputElement>("input[data-k]")) {
        const k = input.dataset.k!;
        if (input.type === "checkbox") partial[k] = input.checked;
        else partial[k] = Number(input.value);
      }
      botEvoFaces.setTune(partial);
      fill();
    }
    if (btn.dataset.act === "export") {
      const out = panel.querySelector<HTMLElement>("[data-out]")!;
      out.hidden = false;
      out.textContent = botEvoFaces.exportTuneJson();
      void navigator.clipboard?.writeText(out.textContent);
    }
  });
}

mountBotEvoTunePanel();




function pipesPlayAgain(): void {
  pipesState = playAgainPipes();
  renderPipes();
  const first = pipesGridEl.querySelector("button:not(:disabled)") as HTMLButtonElement | null;
  first?.focus();
}

/** —— Hull panel sliding tiles (#293) —— */
let tilesState: TileState | null = null;

function isTilesOpen(): boolean {
  return !tilesRoot.classList.contains("hidden");
}

function renderTiles(): void {
  if (!tilesState) return;
  const won = tilesState.phase === "won";
  const upcoming = nextLevel(tilesState.n, tilesState.round);
  const runOver = won && upcoming === null;
  tilesStatusEl.textContent = levelLabel(tilesState);
  tilesMovesEl.textContent =
    tilesState.moves === 1 ? "1 move" : `${tilesState.moves} moves`;
  tilesHintEl.textContent = tilesHint(tilesState.n);
  tilesEndEl.classList.toggle("hidden", !runOver);
  tilesPlayEl.classList.toggle("hidden", runOver);
  tilesNextBtn.classList.toggle("hidden", !(won && upcoming));
  if (runOver) {
    tilesEndBlurb.textContent = tilesEndLine(tilesState.n, tilesState.round);
  }
  tilesGridEl.style.setProperty("--tiles-n", String(tilesState.n));
  tilesGridEl.replaceChildren();
  const cells = tilesState.n * tilesState.n;
  for (let i = 0; i < cells; i++) {
    const value = tilesState.board[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tile-cell";
    btn.setAttribute("role", "gridcell");
    const empty = value === EMPTY;
    if (empty) {
      btn.classList.add("is-empty");
      btn.disabled = true;
      btn.setAttribute("aria-label", "Empty slot");
      btn.textContent = "";
    } else {
      btn.textContent = String(value);
      const home = i === cells - 1 ? EMPTY : i + 1;
      if (home === value) btn.classList.add("is-home");
      const slidable = !won && isAdjacentToEmpty(tilesState.board, i);
      if (slidable) btn.classList.add("is-slidable");
      btn.disabled = won;
      btn.setAttribute(
        "aria-label",
        won ? `Plate ${value}` : slidable ? `Plate ${value}, tap to slide` : `Plate ${value}`,
      );
      const idx = i;
      btn.addEventListener("click", () => {
        if (!tilesState || tilesState.phase !== "playing") return;
        const prevMoves = tilesState.moves;
        tilesState = slideTile(tilesState, idx);
        if (tilesState.phase === "won") cue("puzzleSolve", "win");
        else if (tilesState.moves !== prevMoves) cue("puzzleTap", "tap");
        renderTiles();
      });
    }
    tilesGridEl.appendChild(btn);
  }
}

function openTiles(): void {
  tilesState = startTiles();
  renderTiles();
  tilesRoot.classList.remove("hidden");
  tilesRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  const first = tilesGridEl.querySelector("button.is-slidable") as HTMLButtonElement | null;
  first?.focus();
}

function openMotorWorks(): void {
  mountMotorWorks({
    onExit: () => {
      noteArcadeSessionExit();
      clearHandbookOpenIfIdle();
    },
  });
}

function closeTiles(): void {
  tilesRoot.classList.add("hidden");
  tilesRoot.setAttribute("aria-hidden", "true");
  tilesState = null;
  noteArcadeSessionExit();
  clearHandbookOpenIfIdle();
}

function tilesPlayAgain(): void {
  tilesState = playAgainTiles();
  renderTiles();
  const first = tilesGridEl.querySelector("button.is-slidable") as HTMLButtonElement | null;
  first?.focus();
}

function tilesAdvance(): void {
  if (!tilesState || tilesState.phase !== "won") return;
  tilesState = continueTiles(tilesState);
  renderTiles();
  const first = tilesGridEl.querySelector("button.is-slidable") as HTMLButtonElement | null;
  first?.focus();
}

/** —— Deseret alphabet matching (#79) —— */
const DESERET_PREVIEW_MS = 1000;
let deseretState: DeseretState | null = null;
let deseretRevealTimer = 0;
let deseretPreviewTimer = 0;

function isDeseretOpen(): boolean {
  return !deseretRoot.classList.contains("hidden");
}

function clearDeseretTimers(): void {
  window.clearTimeout(deseretRevealTimer);
  window.clearTimeout(deseretPreviewTimer);
}

function deseretScoreLine(state: DeseretState): string {
  if (state.phase === "preview") {
    return `0 / ${DESERET_ROUND} · 0 correct`;
  }
  const shown =
    state.phase === "won" || state.phase === "lost"
      ? state.asked
      : Math.min(state.asked + 1, DESERET_ROUND);
  return `${shown} / ${DESERET_ROUND} · ${state.correct} correct`;
}

function renderDeseretChart(): void {
  deseretChartEl.replaceChildren();
  for (const g of DESERET_INVENTORY) {
    const pair = document.createElement("div");
    pair.className = "deseret-pair";
    pair.setAttribute("role", "listitem");
    pair.setAttribute("aria-label", `${g.name}, ${g.latin}`);
    const glyph = document.createElement("span");
    glyph.className = "deseret-pair-glyph";
    glyph.textContent = glyphChar(g);
    glyph.setAttribute("aria-hidden", "true");
    const latin = document.createElement("span");
    latin.className = "deseret-pair-latin";
    latin.textContent = g.latin;
    pair.append(glyph, latin);
    deseretChartEl.appendChild(pair);
  }
}

function renderDeseret(): void {
  if (!deseretState) return;
  const ended = deseretState.phase === "won" || deseretState.phase === "lost";
  const previewing = deseretState.phase === "preview";
  const revealing = deseretState.phase === "reveal";
  deseretPreviewEl.classList.toggle("hidden", !previewing);
  deseretPlayEl.classList.toggle("hidden", ended || previewing);
  deseretEndEl.classList.toggle("hidden", !ended);
  deseretScoreEl.textContent = deseretScoreLine(deseretState);
  deseretGlyphEl.classList.toggle("is-reveal", revealing);

  const deseretTitleEl = document.getElementById("deseret-title");
  const deseretKickerEl = document.querySelector("#deseret-root .handbook-kicker");
  const deseretHintEl = document.querySelector("#deseret-root .deseret-hint");
  if (deseretTitleEl) deseretTitleEl.textContent = DESERET_TITLE;
  if (deseretKickerEl) deseretKickerEl.textContent = DESERET_KICKER;
  if (deseretHintEl) deseretHintEl.textContent = DESERET_HINT;

  if (deseretState.phase === "won") {
    deseretStatusEl.textContent = "Round complete";
    deseretEndTitle.textContent = "Nice work";
    deseretEndBlurb.textContent = deseretWinBlurb(deseretState.correct);
    return;
  }
  if (deseretState.phase === "lost") {
    deseretStatusEl.textContent = "Round over";
    deseretEndTitle.textContent = DESERET_LOSE_TITLE;
    deseretEndBlurb.textContent = deseretLoseBlurb(deseretState.correct);
    return;
  }
  if (previewing) {
    deseretStatusEl.textContent = "Study the letters";
    deseretCountdownEl.textContent = String(deseretState.previewCountdown);
    renderDeseretChart();
    return;
  }

  const g = deseretState.prompt.glyph;
  const ch = glyphChar(g);
  deseretGlyphEl.textContent = ch;
  deseretGlyphEl.setAttribute("aria-label", `Deseret capital ${g.name}`);
  if (revealing && deseretState.revealedLatin) {
    deseretStatusEl.textContent = `That was ${deseretState.revealedLatin}`;
  } else {
    deseretStatusEl.textContent = "Match the letter";
  }

  deseretChoicesEl.replaceChildren();
  for (const latin of deseretState.prompt.choices) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "deseret-choice";
    btn.textContent = latin;
    btn.setAttribute("aria-label", `Latin ${latin}`);
    if (revealing) {
      btn.disabled = true;
      if (latin === deseretState.revealedLatin) btn.classList.add("is-correct");
    }
    const pick = latin;
    btn.addEventListener("click", () => deseretChoose(pick));
    deseretChoicesEl.appendChild(btn);
  }
}

function armDeseretPreview(): void {
  window.clearTimeout(deseretPreviewTimer);
  deseretPreviewTimer = window.setTimeout(() => {
    if (!deseretState || deseretState.phase !== "preview") return;
    deseretState = tickPreview(deseretState);
    renderDeseret();
    if (deseretState.phase === "preview") {
      armDeseretPreview();
    } else {
      const first = deseretChoicesEl.querySelector("button") as HTMLButtonElement | null;
      first?.focus();
    }
  }, DESERET_PREVIEW_MS);
}

function deseretChoose(latin: string): void {
  if (!deseretState || deseretState.phase !== "playing") return;
  const next = applyDeseretChoice(deseretState, latin);
  deseretState = next;
  if (next.phase === "reveal") {
    renderDeseret();
    deseretChoicesEl.querySelectorAll(".deseret-choice").forEach((el) => {
      if (el instanceof HTMLButtonElement && el.textContent === latin) {
        el.classList.add("is-wrong");
      }
    });
    window.clearTimeout(deseretRevealTimer);
    deseretRevealTimer = window.setTimeout(() => {
      if (!deseretState || deseretState.phase !== "reveal") return;
      deseretState = advanceDeseret(deseretState);
      renderDeseret();
    }, 900);
    return;
  }
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  renderDeseret();
}

function openDeseret(): void {
  clearDeseretTimers();
  deseretState = startDeseretMatch();
  renderDeseret();
  deseretRoot.classList.remove("hidden");
  deseretRoot.setAttribute("aria-hidden", "false");
  document.body.classList.add("handbook-open");
  armDeseretPreview();
}

function closeDeseret(): void {
  deseretRoot.classList.add("hidden");
  deseretRoot.setAttribute("aria-hidden", "true");
  deseretState = null;
  clearDeseretTimers();
  clearHandbookOpenIfIdle();
}

function deseretPlayAgain(): void {
  clearDeseretTimers();
  deseretState = playAgainDeseret();
  renderDeseret();
  armDeseretPreview();
}

/** Which Lab accordion category is open (null = all collapsed). */
let labOpenGroup: LabScenarioGroup | null = null;
let labOperatorOpenGroup: LabScenarioGroup | null = null;

function scenarioButton(sc: LabScenario): HTMLButtonElement {
  const ready = labScenarioAvailable(sc);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "lab-scenario" + (ready ? "" : " is-coming-soon");
  btn.dataset.scenario = sc.id;
  btn.disabled = !ready;
  btn.innerHTML = `
    <span class="lab-scenario-title-row">
      <span class="lab-scenario-title">${sc.title}</span>
      ${ready ? "" : '<span class="lab-scenario-badge">Soon</span>'}
    </span>
    <span class="lab-scenario-blurb">${sc.blurb}</span>`;
  if (ready) {
    btn.addEventListener("click", () => {
      void runLabScenario(sc.id);
    });
  }
  return btn;
}

function mountScenarioGroups(
  host: HTMLElement,
  scenarios: readonly LabScenario[],
  groups: readonly LabScenarioGroup[],
  openGroup: LabScenarioGroup | null,
  onToggle: (group: LabScenarioGroup) => void,
): void {
  const byGroup = new Map<LabScenarioGroup, LabScenario[]>();
  for (const sc of scenarios) {
    const list = byGroup.get(sc.group) ?? [];
    list.push(sc);
    byGroup.set(sc.group, list);
  }
  host.replaceChildren();
  for (const group of groups) {
    const list = byGroup.get(group);
    if (!list?.length) continue;
    const expanded = openGroup === group;
    const wrap = document.createElement("div");
    wrap.className = "lab-group" + (expanded ? " is-open" : "");
    wrap.dataset.group = group;

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "lab-group-toggle";
    toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
    toggle.setAttribute("aria-controls", `lab-group-items-${group}`);
    const readyCount = list.filter((s) => labScenarioAvailable(s)).length;
    const countLabel =
      readyCount === list.length
        ? `${list.length}`
        : `${readyCount}/${list.length} ready`;
    toggle.innerHTML = `
      <span class="lab-group-toggle-main">
        <span class="lab-group-toggle-title">${LAB_GROUP_LABELS[group]}</span>
        <span class="lab-group-toggle-blurb">${LAB_GROUP_BLURBS[group]}</span>
      </span>
      <span class="lab-group-toggle-meta">
        <span class="lab-group-count">${countLabel}</span>
        <span class="lab-group-chevron" aria-hidden="true">${expanded ? "▾" : "▸"}</span>
      </span>`;
    toggle.addEventListener("click", () => onToggle(group));
    wrap.appendChild(toggle);

    const items = document.createElement("div");
    items.id = `lab-group-items-${group}`;
    items.className = "lab-group-items";
    items.hidden = !expanded;
    if (expanded) {
      for (const sc of list) items.appendChild(scenarioButton(sc));
    }
    wrap.appendChild(items);
    host.appendChild(wrap);
  }
}

function mountLabScenarios(): void {
  const labShelf = scenariosForShelf(LAB_SCENARIOS, "lab").filter(
    (sc) => !isOperatorExperimentGroup(sc.group),
  );
  mountScenarioGroups(
    labScenariosEl,
    labShelf,
    ["which-is-larger", "minigame"],
    labOpenGroup,
    (group) => {
      labOpenGroup = labOpenGroup === group ? null : group;
      mountLabScenarios();
    },
  );
}

function mountLabOperatorScenarios(): void {
  const operator = scenariosForShelf(LAB_SCENARIOS, "lab").filter((sc) =>
    isOperatorExperimentGroup(sc.group),
  );
  mountScenarioGroups(
    labOperatorEl,
    operator,
    ["end", "economy"],
    labOperatorOpenGroup,
    (group) => {
      labOperatorOpenGroup = labOperatorOpenGroup === group ? null : group;
      mountLabOperatorScenarios();
    },
  );
}

function mountArcadeScenarios(): void {
  arcadeScenariosEl.replaceChildren();
  for (const sc of scenariosForShelf(LAB_SCENARIOS, "arcade")) {
    arcadeScenariosEl.appendChild(scenarioButton(sc));
  }
}

async function runLabScenario(id: string): Promise<void> {
  if (animating) return;
  const sc = getLabScenario(id);
  if (!sc || !labScenarioAvailable(sc)) return;
  if (sc.kind === "standalone") {
    if (scenarioShelf(sc.id) === "arcade") armArcadeSession();
    if (sc.standaloneId === "egg-bot-evolution") {
      openBotEvo();
      return;
    }
    if (sc.standaloneId === "motor-works") {
      openMotorWorks();
      return;
    }
    if (sc.standaloneId === "urinal-rule-parking") {
      openUrp();
      return;
    }
    if (sc.standaloneId === "backup-fuel-pipes") {
      openPipes();
      return;
    }
    if (sc.standaloneId === "hull-panel") {
      openTiles();
      return;
    }
    if (sc.standaloneId === "deseret-match") {
      openDeseret();
      return;
    }
    const script = STANDALONE_TO_SCRIPT[sc.standaloneId];
    if (script) openNumberCompare(script);
    return;
  }
  // Charter drop-in. Stay on the board; do not bounce back to Home.
  closeLab({ returnHome: false });
  hideHome();
  hideEndScreen();
  hideDuelResultSplash();
  duelRoot.classList.add("hidden");
  visualNode = {};
  const next = sc.build();
  await commitState(next);
}

/** Operator entry: `?lab=<id>` or `?lab=open`, `?arcade=<id>` or `?arcade=open`. */
function consumeDoorDeepLink(): void {
  const params = new URLSearchParams(window.location.search);
  const arcadeId = params.get("arcade");
  const labId = params.get("lab");
  if (arcadeId) {
    if (arcadeId === "1" || arcadeId === "open") {
      openArcade();
      return;
    }
    if (getLabScenario(arcadeId) && scenarioShelf(arcadeId) === "arcade") {
      openArcade();
      void runLabScenario(arcadeId);
    }
    return;
  }
  if (!labId) return;
  if (labId === "1" || labId === "open") {
    openLab();
    return;
  }
  const sc = getLabScenario(labId);
  if (!sc) return;
  if (scenarioShelf(sc.id) === "arcade") {
    openArcade();
    void runLabScenario(sc.id);
    return;
  }
  openLab();
  void runLabScenario(sc.id);
}

document.getElementById("btn-lab")?.addEventListener("click", () => showHome());
document.getElementById("door-arcade")?.addEventListener("click", () => openArcade());
document.getElementById("door-journey")?.addEventListener("click", () => hideHome());
document.getElementById("door-lab")?.addEventListener("click", () => {
  if (doorLabBtn.disabled) return;
  openLab();
});
document.getElementById("arcade-close")?.addEventListener("click", () => closeArcade());
document.getElementById("arcade-backdrop")?.addEventListener("click", () => closeArcade());
document.getElementById("lab-close")?.addEventListener("click", () => closeLab());
document.getElementById("lab-backdrop")?.addEventListener("click", () => closeLab());
document.getElementById("eac-close")?.addEventListener("click", () => closeEasternArabicCompare());
document.getElementById("eac-backdrop")?.addEventListener("click", () => closeEasternArabicCompare());
document.getElementById("urp-close")?.addEventListener("click", () => closeUrp());
urpPauseBtn.addEventListener("click", () => toggleUrpPause());
document.getElementById("urp-backdrop")?.addEventListener("click", () => closeUrp());
urpRetryBtn.addEventListener("click", () => beginUrpTower());
urpToShelfBtn.addEventListener("click", () => closeUrp());
urpPromoteBtnEl.addEventListener("click", () => {
  if (!urpState || urpState.phase !== "promoting") return;
  urpState = acknowledgePromotion(urpState);
  urpPromoteEl.classList.add("hidden");
  renderUrp();
  urpStartTimer();
});
document.getElementById("eac-again")?.addEventListener("click", () => eacPlayAgain());
document.getElementById("eac-done")?.addEventListener("click", () => {
  closeEasternArabicCompare();
  openLab();
});
document.getElementById("botevo-close")?.addEventListener("click", () => closeBotEvo());
document.getElementById("botevo-backdrop")?.addEventListener("click", () => closeBotEvo());
botEvoBeginBtn.addEventListener("click", () => dismissBotEvoStageCard());
botEvoKeepBtn.addEventListener("click", () => {
  const save = readBotEvoSave(botEvoStorage());
  if (save) resumeBotEvo(save);
  else startBotEvoPlay();
});
botEvoStartOverBtn.addEventListener("click", () => startOverBotEvo());
document.getElementById("botevo-again")?.addEventListener("click", () => botEvoPlayAgain());
document.getElementById("botevo-done")?.addEventListener("click", () => {
  closeBotEvo();
});
botEvoDropBtn.addEventListener("click", () => botEvoDrop());
botEvoPauseBtn.addEventListener("click", () => toggleBotEvoPause());
document.getElementById("pipes-close")?.addEventListener("click", () => closePipes());
document.getElementById("pipes-backdrop")?.addEventListener("click", () => closePipes());
document.getElementById("pipes-again")?.addEventListener("click", () => pipesPlayAgain());
document.getElementById("pipes-done")?.addEventListener("click", () => {
  closePipes();
});
document.getElementById("tiles-close")?.addEventListener("click", () => closeTiles());
document.getElementById("tiles-backdrop")?.addEventListener("click", () => closeTiles());
document.getElementById("tiles-again")?.addEventListener("click", () => tilesPlayAgain());
document.getElementById("tiles-next")?.addEventListener("click", () => tilesAdvance());
document.getElementById("tiles-done")?.addEventListener("click", () => {
  closeTiles();
});
document.getElementById("deseret-close")?.addEventListener("click", () => closeDeseret());
document.getElementById("deseret-backdrop")?.addEventListener("click", () => closeDeseret());
document.getElementById("deseret-again")?.addEventListener("click", () => deseretPlayAgain());
document.getElementById("deseret-done")?.addEventListener("click", () => {
  closeDeseret();
  openLab();
});
eacHintBtn.addEventListener("click", () => eacHint());
eacResetBtn.addEventListener("click", () => eacReset());
eacLeftBtn.addEventListener("click", () => eacChoose("left"));
eacRightBtn.addEventListener("click", () => eacChoose("right"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (isMotorWorksOpen()) {
      e.preventDefault();
      closeMotorWorks();
      return;
    }
    if (isBotEvoOpen()) {
      e.preventDefault();
      closeBotEvo();

      return;
    }
    if (isUrpOpen()) {
      e.preventDefault();
      closeUrp();
      return;
    }
    if (isDeseretOpen()) {
      e.preventDefault();
      closeDeseret();
      return;
    }
    if (isTilesOpen()) {
      e.preventDefault();
      closeTiles();
      return;
    }
    if (isPipesOpen()) {
      e.preventDefault();
      closePipes();
      return;
    }
    if (isEacOpen()) {
      e.preventDefault();
      closeEasternArabicCompare();
      return;
    }
    if (!arcadeRoot.classList.contains("hidden")) {
      closeArcade();
      return;
    }
    if (!labRoot.classList.contains("hidden")) {
      closeLab();
      return;
    }
    if (
      !homeRoot.classList.contains("hidden") &&
      fleetCard.classList.contains("mode-standings")
    ) {
      hideHome();
    }
    return;
  }
  if (isBotEvoOpen() && botEvoState && botEvoState.phase !== "lost") {
    if (e.key === "p" || e.key === "P") {
      e.preventDefault();
      toggleBotEvoPause();
      return;
    }
    if (botEvoPaused) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      botEvoState = aimColumn(botEvoState, botEvoState.aimCol - 1);
      renderBotEvo();
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      botEvoState = aimColumn(botEvoState, botEvoState.aimCol + 1);
      renderBotEvo();
      return;
    }
    if (e.key === "ArrowDown" || e.key === " ") {
      e.preventDefault();
      botEvoDrop();
      return;
    }
  }
  if (!isEacOpen() || !eacState || eacState.phase !== "playing") return;
  // Point-at-winner: < / ← = left larger; > / → = right larger
  if (e.key === "ArrowLeft" || e.key === "<" || e.key === ",") {
    e.preventDefault();
    eacChoose("left");
  } else if (e.key === "ArrowRight" || e.key === ">" || e.key === ".") {
    e.preventDefault();
    eacChoose("right");
  } else if (e.key === "h" || e.key === "H") {
    e.preventDefault();
    eacHint();
  } else if (e.key === "r" || e.key === "R") {
    // Avoid stealing browser refresh chord when meta/ctrl held
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    eacReset();
  }
});
mountArcadeScenarios();
mountLabScenarios();
mountLabOperatorScenarios();
labShowExperimentsBtn.addEventListener("click", () => {
  const show = labOperatorEl.hidden;
  labOperatorEl.hidden = !show;
  labShowExperimentsBtn.setAttribute("aria-expanded", show ? "true" : "false");
  labShowExperimentsBtn.textContent = show ? "Hide more tools" : "Show more tools";
});
syncLabDoor();
document.body.classList.add("home-open");
document.getElementById("app")?.setAttribute("inert", "");
homeRoot.dataset.ready = "1";
focusArcadeDoor();
consumeDoorDeepLink();

setupToggle.addEventListener("click", () => {
  const showingStandings = fleetCard.classList.contains("mode-standings");
  setSetupCollapsed(!showingStandings);
});

btnNew.addEventListener("click", () => startGame(includeHuman.checked));
btnSelf.addEventListener("click", () => {
  if (animating) return;
  hideWelcomeCard();
  includeHuman.checked = false;
  visualNode = {};
  clearAllFx();
  let s = createGame({
    playerCount: Number(playerCountInput.value) || 4,
    humanSeat: false,
    seed: Date.now() >>> 0,
  });
  for (let i = 0; i < 100 && s.phase !== "game_over"; i++) {
    s = resolveDuelAiFully(s);
    if (s.phase === "game_over") break;
    if (s.phase === "await_duel") {
      s = applyAction(s, heuristicAI(s));
      continue;
    }
    s = applyAction(s, heuristicAI(s));
  }
  state = s;
  setSetupCollapsed(true);
  btnQuit.classList.remove("hidden");
  render();
  if (s.phase === "game_over") showEndScreen(s);
});

btnQuit.addEventListener("click", () => {
  if (!state || animating) return;
  if (!confirm("Quit this expedition? The ledger will not write a winner.")) return;
  const human = state.players.find((p) => p.agent === "human");
  state = resignGame(state, human?.id ?? state.players[0].id);
  render();
  showEndScreen(state);
});

document.getElementById("end-again")?.addEventListener("click", () => {
  hideEndScreen();
  setSetupCollapsed(false);
  startGame(includeHuman.checked);
});
document.getElementById("end-close")?.addEventListener("click", () => {
  hideEndScreen();
  state = null;
  btnQuit.classList.add("hidden");
  setSetupCollapsed(false);
  render();
});

document.getElementById("duel-result-ok")?.addEventListener("click", () => {
  hideDuelResultSplash();
  render();
});

document.getElementById("announce-ok")?.addEventListener("click", () => {
  hideAnnouncement();
  render();
});

btnRefuel.addEventListener("click", () => {
  if (!state) return;
  const legal = getLegalActions(state);
  void act({ type: "refuel", amount: Math.min(legal.refuelMax, 10) });
});
btnRoll.addEventListener("click", () => {
  if (!state) return;
  if (state.phase === "await_move") void act({ type: "move" });
  else void act({ type: "roll" });
});
btnBuy.addEventListener("click", () => void act({ type: "buy" }));
btnSell.addEventListener("click", () => {
  if (!state) return;
  const legal = getLegalActions(state);
  if (legal.sell && legal.sellNodeId) {
    dossier.open(currentPlayer(state).id, legal.sellNodeId);
  }
});
btnStation.addEventListener("click", () => void act({ type: "place_station" }));
btnEnd.addEventListener("click", () => void act({ type: "end_turn" }));
btnBreakMinus.addEventListener("click", () => {
  if (!state || state.phase !== "await_move") return;
  void act({ type: "set_break", spaces: Math.max(0, state.breakSpaces - 1) });
});
btnBreakPlus.addEventListener("click", () => {
  if (!state || state.phase !== "await_move" || !state.lastRoll) return;
  void act({
    type: "set_break",
    spaces: Math.min(state.lastRoll.total, state.breakSpaces + 1),
  });
});

btnDoublesFlip.addEventListener("click", () => {
  if (!state) return;
  const legal = getLegalActions(state);
  if (!legal.doublesFlip) return;
  void act({ type: "set_doubles_flip", flip: !legal.doublesFlipOn });
});

function requestCourse(
  direction: "forward" | "backward",
): void {
  if (!state) return;
  const p = currentPlayer(state);
  const legal = getLegalActions(state);
  if (!legal.setDirection || !p.canBidirectional || p.directionLocked) return;
  if (p.moveDirection === direction) return;
  void act({ type: "set_direction", direction });
}

btnDirFwd.addEventListener("click", () => requestCourse("forward"));
btnDirBack.addEventListener("click", () => requestCourse("backward"));

for (const btn of document.querySelectorAll<HTMLButtonElement>(
  "#duel-root button[data-stance]",
)) {
  btn.addEventListener("click", () => {
    if (btn.disabled) return;
    const stance = btn.dataset.stance as DuelStance;
    void act({ type: "duel_stance", stance });
  });
}
for (const btn of document.querySelectorAll<HTMLButtonElement>(
  "#duel-root button[data-roll]",
)) {
  btn.addEventListener("click", () => {
    if (btn.disabled) return;
    void act({ type: "duel_roll" });
  });
}

/**
 * Fuel tank as unit dots (language A): ● full · ◐ half · ○ empty.
 * 10 segments scaled to maxFuel, quantized to half-segments.
 * Reserve block bars (▓░) for non-fuel meters elsewhere.
 */
function fuelTankBar(fuel: number, maxFuel: number, segments = 10): string {
  const max = Math.max(1, maxFuel);
  // Nearest half-segment (0, 0.5, 1, … segments)
  const halfSteps = Math.round(
    Math.min(1, Math.max(0, fuel / max)) * segments * 2,
  );
  let full = Math.floor(halfSteps / 2);
  let half = halfSteps % 2;
  if (full >= segments) {
    full = segments;
    half = 0;
  }
  const empty = Math.max(0, segments - full - half);
  return `${"●".repeat(full)}${half ? "◐" : ""}${"○".repeat(empty)}`;
}

/** True when board + sidebar stack (portrait tablet / phone). */
function isStackedShell(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return (
    window.matchMedia("(max-width: 900px)").matches ||
    window.matchMedia("(max-width: 1180px) and (orientation: portrait)").matches
  );
}

/**
 * Squish the square map into the play area *below* the top menu (#83).
 *
 * iPad Pro 11" landscape (~1194×834 CSS px) is roughly 16:10 overall; after the
 * title + Speed/Lab/Ops/New game/Quit row the remaining play strip is shorter.
 * A width-driven square board (side ≈ column width) is taller than that strip
 * and clips Titan/Enceladus/Holst at the bottom.
 *
 * Fix: available height = visual viewport bottom − header bottom − buffer
 * (measured, not guessed). side = min(column width, that height).
 */
function fitBoardToViewport(): void {
  const canvas = document.getElementById("board") as HTMLCanvasElement | null;
  const top = document.querySelector(".top") as HTMLElement | null;
  const layout = document.querySelector(".layout") as HTMLElement | null;
  const boardPanel = document.querySelector(".board-panel") as HTMLElement | null;
  const boardStage = document.querySelector(".board-stage") as HTMLElement | null;
  if (!canvas || !top) return;

  const vv = window.visualViewport;
  const vh = vv?.height ?? window.innerHeight;
  const vw = vv?.width ?? window.innerWidth;
  const vOffset = vv?.offsetTop ?? 0;
  const viewBottom = vOffset + vh;

  const topRect = top.getBoundingClientRect();
  // Buffer under the menu row (padding around Lab/Ops buttons)
  const buffer = 16;
  const availH = Math.floor(viewBottom - topRect.bottom - buffer);

  const landscape = vw > vh;
  const shortWide = landscape && vh <= 1100;
  const overflowing =
    canvas.getBoundingClientRect().bottom > viewBottom - 2;

  if ((!shortWide && !overflowing) || availH < 120) {
    canvas.style.removeProperty("width");
    canvas.style.removeProperty("height");
    canvas.style.removeProperty("max-width");
    canvas.style.removeProperty("max-height");
    boardStage?.style.removeProperty("width");
    boardStage?.style.removeProperty("height");
    boardPanel?.style.removeProperty("max-height");
    boardPanel?.style.removeProperty("height");
    layout?.style.removeProperty("height");
    layout?.style.removeProperty("max-height");
    document.documentElement.style.removeProperty("--board-fit");
    document.documentElement.style.removeProperty("--header-bottom");
    return;
  }

  document.documentElement.style.setProperty(
    "--header-bottom",
    `${Math.ceil(topRect.bottom)}px`,
  );

  // 1) Lock the game grid to the strip under the menu (height only)
  const layoutH = Math.max(160, availH);
  if (layout) {
    layout.style.height = `${layoutH}px`;
    layout.style.maxHeight = `${layoutH}px`;
    layout.style.minHeight = "0";
    layout.style.overflow = "hidden";
  }
  if (boardPanel) {
    boardPanel.style.height = "100%";
    boardPanel.style.maxHeight = "100%";
    boardPanel.style.minHeight = "0";
    boardPanel.style.overflow = "hidden";
  }

  // 2) Column width from panel (or estimate); height from locked strip
  let availW = Math.floor(vw * 0.65);
  if (boardPanel) {
    const r = boardPanel.getBoundingClientRect();
    if (r.width > 48) availW = Math.floor(r.width);
  }
  const panelH =
    boardPanel && boardPanel.clientHeight > 40
      ? boardPanel.clientHeight
      : layoutH;

  // Square must fit BOTH axes of the play strip (this is the squish)
  const side = Math.max(140, Math.min(availW, panelH, layoutH));

  if (boardStage) {
    boardStage.style.width = `${side}px`;
    boardStage.style.height = `${side}px`;
  }
  canvas.style.setProperty("width", "100%", "important");
  canvas.style.setProperty("height", "100%", "important");
  canvas.style.setProperty("max-width", "100%", "important");
  canvas.style.setProperty("max-height", "100%", "important");
  document.documentElement.style.setProperty("--board-fit", `${side}px`);
}

/** Size log from bottom of Pilot Controls to bottom of the board panel. */
function resizeLog(): void {
  fitBoardToViewport();

  const board = document.querySelector(".board-panel") as HTMLElement;
  const pilotControls = document.getElementById(
    "pilot-controls",
  ) as HTMLElement;
  const logCard = document.querySelector(".log-card") as HTMLElement;
  if (!board || !pilotControls || !logCard) return;

  // Stacked iPad/phone: fixed compact log (CSS also caps). Don't stretch to map.
  if (isStackedShell()) {
    logCard.style.height = "120px";
    logCard.style.maxHeight = "120px";
    logCard.style.flex = "0 0 auto";
    return;
  }

  const gap = 10;
  const boardBottom = board.getBoundingClientRect().bottom;
  const pilotBottom = pilotControls.getBoundingClientRect().bottom;
  const remaining = boardBottom - pilotBottom - gap;
  const h = Math.max(80, remaining);
  logCard.style.height = `${h}px`;
  logCard.style.maxHeight = `${h}px`;
  logCard.style.flex = "0 0 auto";
}

function render(): void {
  drawBoard();
  ambientLoop.sync();
  renderSide();
  resizeLog();
  updateDuelModal(state);
  setAiDifficultyLocked(!!state && state.phase !== "game_over");
  dossier.refresh();
  paintAuctionPrompt();
  syncCameraBeats();
  syncTurnSpotlight();
}

function renderSide(): void {
  if (!state) {
    logEl.textContent = "";
    rankingsEl.textContent = "—";
    btnCopyLog.disabled = true;
    for (const b of [btnRefuel, btnRoll, btnBuy, btnSell, btnStation, btnEnd]) {
      b.disabled = true;
    }
    return;
  }

  btnCopyLog.disabled = state.log.length === 0;

  const p = currentPlayer(state);
  const legal = getLegalActions(state);

  // Charter standings = scoreboard + full seat status (Rockets panel merged in)
  const ranks = rankings(state);
  const fallen = state.players
    .filter((pl) => pl.eliminated)
    .sort((a, b) => {
      const ra = a.eliminatedOnRound ?? state!.round;
      const rb = b.eliminatedOnRound ?? state!.round;
      if (ra !== rb) return ra - rb;
      const ta = a.eliminatedOnTurn ?? 0;
      const tb = b.eliminatedOnTurn ?? 0;
      return ta - tb;
    });
  const standingRows: { pl: Player; worth: number; rankLabel: string }[] = [
    ...ranks.map((r) => ({
      pl: r.player,
      worth: r.worth,
      rankLabel: `#${r.rank}`,
    })),
    ...fallen.map((pl) => ({
      pl,
      worth: netWorth(state!, pl),
      rankLabel: "OUT",
    })),
  ];
  const maxFuel = state.config.maxFuel;
  const vibePc = state.pendingCharterChoice;
  const vibeChooser =
    vibePc?.kind === "vibe_kick"
      ? state.players.find((x) => x.id === vibePc.chooserId)
      : undefined;
  const vibePick = vibeChooser?.agent === "human";
  const vibeTargets = vibePick ? vibeKickTargets(state, vibeChooser!.id) : [];
  if (!vibeTargets.some((t) => t.id === vibeKickSelectedId)) {
    vibeKickSelectedId = null;
  }
  rankingsEl.innerHTML = standingRows
    .map(({ pl, worth, rankLabel }) => {
      const active = pl.id === p.id && state!.phase !== "game_over";
      const lead = rankLabel === "#1" ? " lead" : "";
      // Subscripts OK here — standings row height was min-height on name button (#64), not glyphs
      const plProp = PROPELLANTS[pl.propellant].short;
      const shown = shipNodeId(pl.id, pl.position);
      const at = getNode(state!.board, shown).name;
      const skip = !pl.eliminated && pl.skipTurns ? " · skip" : "";
      // Soft death-risk signal (#3) — display only, never a rules change
      const atRisk = goingUnderFlags(state!, pl);
      const riskBadge = atRisk.atRisk
        ? `<span class="at-risk-badge" title="Going under: ${atRisk.reasons.join(" · ")}" role="img" aria-label="Going under">⚠</span>`
        : "";
      const bar = fuelTankBar(pl.fuel, maxFuel);
      const barTone =
        pl.eliminated || pl.fuel <= 1
          ? " fuel-bar-red"
          : pl.fuel <= 3
            ? " fuel-bar-amber"
            : "";
      const isKickTarget = vibeTargets.some((t) => t.id === pl.id);
      const kickable = isKickTarget ? " vibe-kickable" : "";
      const selected =
        isKickTarget && pl.id === vibeKickSelectedId ? " vibe-kick-selected" : "";
      const name = escapeHtml(rocketTitle(pl));
      const rowTitle =
        kickable !== ""
          ? `Kick ${name} off the ledger`
          : `Open ${name}'s ledger`;
      const kickAttr =
        kickable !== "" ? ` data-kick-id="${pl.id}"` : "";
      // Single-line markup: avoids anonymous whitespace grid items if pre-wrap sneaks back
      return `<div class="rank-row rank-open${lead}${active ? " active" : ""}${pl.eliminated ? " out" : ""}${atRisk.atRisk ? " at-risk" : ""}${kickable}${selected}" data-dossier-id="${pl.id}"${kickAttr} role="button" tabindex="0" title="${rowTitle}" aria-label="${rowTitle}"><div class="swatch" style="background:${pl.color}" aria-hidden="true"></div><div class="rank-body"><div class="rank-top"><span class="rank-id">${rankLabel} ${name}${skip} · <span class="rank-prop">${plProp}</span>${riskBadge}</span><span class="rank-money"><span class="cash">${formatMoney(pl.cash)} cash</span> · NW ${formatMoney(worth)}</span></div><div class="rank-detail"><span class="fuel-bar${barTone}" title="Fuel ${pl.fuel} / ${maxFuel}" aria-label="Fuel ${pl.fuel} of ${maxFuel}">${bar}</span> <span class="fuel-n">${pl.fuel}</span> fuel · ${pl.properties.length} claims · ${at}</div></div></div>`;
    })
    .join("");

  // Charter pick banner
  const choiceHint = document.getElementById("charter-choice-hint");
  if (choiceHint) {
    const pc = state.pendingCharterChoice;
    const humanChooser =
      pc &&
      state.players.find((x) => x.id === pc.chooserId)?.agent === "human";
    choiceHint.classList.toggle(
      "vibe-kick-active",
      !!pc && !!humanChooser && pc.kind === "vibe_kick",
    );
    if (pc && humanChooser && pc.kind === "vibe_kick") {
      choiceHint.classList.remove("hidden");
      if (vibeTargets.length === 0) {
        choiceHint.innerHTML =
          `<span>Vibe-code authority: no computer rocket left to remove.</span> ` +
          `<button type="button" class="charter-choice-btn" data-charter-action="vibe-kick-none">Continue</button>`;
      } else if (vibeKickSelectedId) {
        const targetName = escapeHtml(
          rocketTitle(state.players.find((x) => x.id === vibeKickSelectedId)!),
        );
        choiceHint.innerHTML =
          `<span>Remove ${targetName} from the ledger?</span> ` +
          `<button type="button" class="charter-choice-btn" data-charter-action="vibe-kick-confirm">Confirm</button> ` +
          `<button type="button" class="charter-choice-btn secondary" data-charter-action="vibe-kick-cancel">Cancel</button>`;
      } else {
        choiceHint.textContent =
          "Vibe-code authority: tap an AI rocket in standings to remove them.";
      }
    } else if (pc && humanChooser) {
      choiceHint.classList.remove("hidden");
      choiceHint.textContent =
        pc.kind === "olbers_station"
          ? "Olbers award: click a station hub (Elon · Holst · Daktulios) on the board."
          : "Blockchain reassignment: click an opponent claim on the board.";
    } else {
      choiceHint.classList.add("hidden");
      choiceHint.textContent = "";
    }
  }

  const humanPickPending =
    !!state.pendingCharterChoice &&
    state.players.find((x) => x.id === state!.pendingCharterChoice!.chooserId)
      ?.agent === "human";
  const can =
    !animating &&
    !humanPickPending &&
    !humanAuctionNeedsInput(state) &&
    p.agent === "human" &&
    state.phase !== "game_over" &&
    state.phase !== "await_duel";
  btnRefuel.disabled = !can || !legal.refuel;
  const rollOrMove =
    state.phase === "await_move" ? legal.move : legal.roll;
  btnRoll.disabled = !can || !rollOrMove;
  btnRoll.textContent =
    state.phase === "await_move"
      ? `Move (${(state.lastRoll?.total ?? 0) - legal.breakSpaces})`
      : "Roll";
  btnBuy.disabled = !can || !legal.buy;
  btnSell.disabled = !can || !legal.sell;
  btnStation.disabled = !can || !legal.placeStation;
  btnEnd.disabled = !can || !legal.endTurn;
  btnNew.disabled = animating;
  btnSelf.disabled = animating;

  // Telemetry screen
  const node = getNode(state.board, p.position);
  const teleLines: string[] = [];
  if (state.phase === "game_over") {
    teleLines.push("STATUS: GAME OVER");
    teleLines.push("");
  } else if (p.eliminated) {
    teleLines.push("STATUS: ELIMINATED");
    teleLines.push("");
  } else if (animating) {
    teleLines.push("STATUS: MOVING");
    teleLines.push("");
  } else if (state.phase === "await_duel") {
    teleLines.push("STATUS: DUEL");
    teleLines.push("");
  } else if (state.phase === "await_move" && state.lastRoll) {
    const roll = state.lastRoll;
    const m = roll.total - legal.breakSpaces;
    teleLines.push(
      `DICE ${roll.d1}+${roll.d2}=${roll.total} · break ${legal.breakSpaces} · move ${m}`,
    );
    if (legal.doublesFlip) {
      teleLines.push("Doubles! You may turn around for this move.");
    }
    teleLines.push(
      p.freeLeavePending && legal.leaveBurnPreview === 0
        ? "leave burn FREE (comet dust)"
        : `leave burn ~${legal.leaveBurnPreview}`,
    );
  } else if (state.phase === "await_post_land") {
    const landOwner = state.owners[node.id]
      ? state.players.find((x) => x.id === state!.owners[node.id])
      : undefined;
    const ctx = isPurchasable(node) && !state.owners[node.id]
      ? `claim available ${formatMoney(node.price ?? 0)}`
      : state.owners[node.id] === p.id
        ? "you own this body"
        : landOwner
          ? `owned by ${rocketTitle(landOwner)}`
          : "insertion free";
    teleLines.push(`LANDED: ${node.name}`);
    teleLines.push(ctx);
  } else if (state.phase === "await_action") {
    if (legal.warp && p.warpCharges > 0 && p.agent === "human") {
      teleLines.push(`WARP ×${p.warpCharges} — click a board node`);
      teleLines.push(`or Roll for normal transit`);
    } else if (p.warpCharges > 0) {
      teleLines.push(`STATUS: READY · WARP ×${p.warpCharges}`);
      teleLines.push(`FUEL ${p.fuel}/${state!.config.maxFuel} · CLAIMS ${p.properties.length}`);
    } else if (!p.rolledThisTurn && p.parkCount > 0) {
      teleLines.push(`STATUS: PARKED`);
      teleLines.push(`park count ${p.parkCount}`);
    } else {
      teleLines.push(`STATUS: READY`);
      teleLines.push(`FUEL ${p.fuel}/${state!.config.maxFuel} · CLAIMS ${p.properties.length}`);
    }
  } else {
    teleLines.push(`STATUS: ${state.phase}`);
    teleLines.push(`FUEL ${p.fuel}/${state!.config.maxFuel}`);
  }
  telemetryEl.className = `telemetry${
    p.fuel <= 1 ? " fuel-red" : p.fuel <= 3 ? " fuel-amber" : ""
  }`;
  telemetryEl.innerHTML = teleLines
    .map((t, i) => `<div${i === 1 ? ' class="line2"' : ""}>${t}</div>`)
    .join("");

  // Course (palindrome #47) — only while facing can still change
  if (
    can &&
    p.canBidirectional &&
    !p.directionLocked &&
    (state.phase === "await_move" || state.phase === "await_action")
  ) {
    dirRow.classList.remove("hidden-vis");
    btnDirFwd.disabled = false;
    btnDirBack.disabled = false;
    btnDirFwd.classList.toggle("selected", p.moveDirection === "forward");
    btnDirBack.classList.toggle("selected", p.moveDirection === "backward");
    dirHint.textContent =
      p.moveDirection === "backward" ? "retrograde" : "prograde";
  } else if (p.canBidirectional && p.directionLocked && can) {
    dirRow.classList.remove("hidden-vis");
    btnDirFwd.disabled = true;
    btnDirBack.disabled = true;
    btnDirFwd.classList.toggle("selected", p.moveDirection === "forward");
    btnDirBack.classList.toggle("selected", p.moveDirection === "backward");
    dirHint.textContent =
      p.moveDirection === "backward" ? "locked ◀" : "locked ▶";
  } else {
    dirRow.classList.add("hidden-vis");
    btnDirFwd.disabled = true;
    btnDirBack.disabled = true;
  }

  // Break row — fixed 36px, visibility toggled
  if (state.phase === "await_move" && state.lastRoll) {
    breakRow.classList.remove("hidden-vis");
    breakCountEl.textContent = String(legal.breakSpaces);
    if (legal.breakSpaces > 0 && p.freeBreakPending) {
      breakCostEl.textContent = "FREE (M&Ms)";
    } else if (legal.breakSpaces > 0) {
      breakCostEl.textContent = `−${legal.breakFuelCost} fuel`;
    } else if (p.freeBreakPending) {
      breakCostEl.textContent = "free brake ready";
    } else {
      breakCostEl.textContent = "0 fuel";
    }
    // Path preview sticky hint (esp. tablet — no hover)
    if (can && p.agent === "human") {
      breakCostEl.title =
        "Click/tap a stop on your rocket-color path to land there";
      if (legal.breakSpaces === 0 && !p.freeBreakPending) {
        breakCostEl.textContent = "0 fuel · path click to land";
      }
    } else {
      breakCostEl.title = "";
    }
    btnDoublesFlip.hidden = !(legal.doublesFlip && can);
    btnDoublesFlip.disabled = !can || animating;
    btnDoublesFlip.classList.toggle("selected", legal.doublesFlipOn);
    btnDoublesFlip.setAttribute("aria-pressed", String(legal.doublesFlipOn));
    btnBreakMinus.disabled = !can || legal.breakSpaces <= 0;
    btnBreakPlus.disabled =
      !can || legal.breakSpaces >= legal.maxBreak;
  } else {
    breakRow.classList.add("hidden-vis");
    btnDoublesFlip.hidden = true;
    if (routeHoverStop !== null) routeHoverStop = null;
  }

  btnSell.textContent = "Sell a world";

  if (legal.buy) btnBuy.textContent = `Buy (${formatMoney(legal.buyPrice)})`;
  else {
    const here = getNode(state.board, p.position);
    const ownerId = state.owners[here.id];
    if (ownerId && ownerId !== p.id) {
      const o = state.players.find((x) => x.id === ownerId);
      btnBuy.textContent = `Owned by ${o ? rocketTitle(o) : "?"}`;
    } else if (isPurchasable(here) && p.cash < (here.price ?? 0)) {
      btnBuy.textContent = `Need ${formatMoney(here.price ?? 0)}`;
    } else if (!isPurchasable(here)) btnBuy.textContent = "Not for sale";
    else btnBuy.textContent = "Buy";
  }

  if (legal.placeStation) {
    const cost = legal.placeStationCost;
    btnStation.textContent =
      cost > 0
        ? `Add fuel stop ${formatMoney(cost)} (${p.stationsInHand} left)`
        : `Add fuel stop free (${p.stationsInHand} left)`;
  } else {
    const here = getNode(state.board, p.position);
    if (state.owners[here.id] !== p.id) btnStation.textContent = "Depot (must own)";
    else if (state.stations[here.id]) btnStation.textContent = "Depot built";
    else if (p.stationsInHand <= 0) btnStation.textContent = "No depots left";
    else if (here.kind !== "planet" && here.kind !== "moon")
      btnStation.textContent = "Depot (moons/planets only)";
    else if (
      p.depotsPlacedThisCircuit > 0 &&
      p.cash < depotPlaceCashCost(p.depotsPlacedThisCircuit, here.price)
    ) {
      btnStation.textContent = `Need ${formatMoney(depotPlaceCashCost(p.depotsPlacedThisCircuit, here.price))} for depot`;
    } else btnStation.textContent = "Place depot";
  }

  logEl.textContent = "";
  const maxLog = 60;
  const start = Math.max(0, state.log.length - maxLog);
  for (let i = state.log.length - 1; i >= start; i--) {
    const line = state.log[i];
    // Belt-and-suspenders: never show engine reseed crumbs in the UI (#56)
    if (/↺|^\s*seed\[/i.test(line)) continue;
    const div = document.createElement("div");
    if (/Winner|claims|collects|Heliopoly|wins Gravity|auctions |bids |docking rights|sells /i.test(line))
      div.className = "ok";
    else if (
      /eliminated|bankruptcy|stranded|cannot leave|boil-off|forfeit|TIE/i.test(
        line,
      )
    )
      div.className = "bad";
    else if (/rolls|Round|burns|Duel/i.test(line)) div.className = "warn";
    const hex = i.toString(16).padStart(2, "0").toUpperCase();
    div.textContent = `${hex}:${line}`;
    logEl.appendChild(div);
  }
  logEl.scrollTop = 0;
}

/** Map board unit coords → canvas pixels so every node + label fits. */
function boardProjector(board: ReturnType<typeof createV0Board>, w: number, h: number) {
  const nodes = nodeList(board);
  let minX = 0.5;
  let minY = 0.5;
  let maxX = 0.5;
  let maxY = 0.5;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x);
    maxY = Math.max(maxY, n.y);
  }
  // Include full outer ring around sun (0.5, 0.5)
  for (const r of board.rings) {
    minX = Math.min(minX, 0.5 - r);
    minY = Math.min(minY, 0.5 - r);
    maxX = Math.max(maxX, 0.5 + r);
    maxY = Math.max(maxY, 0.5 + r);
  }
  const bw = Math.max(0.01, maxX - minX);
  const bh = Math.max(0.01, maxY - minY);
  // Padding for labels / ships (pixels)
  const margin = 48;
  const scale = Math.min((w - 2 * margin) / bw, (h - 2 * margin) / bh);
  const ox = (w - scale * bw) / 2 - scale * minX;
  const oy = (h - scale * bh) / 2 - scale * minY;
  const project = (x: number, y: number) => ({
    x: ox + scale * x,
    y: oy + scale * y,
  });
  const sun = project(0.5, 0.5);
  return { project, sun, scale };
}

/** Human can click path to set break / land (#15). */
function humanRoutePreviewReady(): boolean {
  if (!state || animating) return false;
  const p = currentPlayer(state);
  return (
    p.agent === "human" &&
    state.phase === "await_move" &&
    !!state.lastRoll &&
    state.lastRoll.total > 0
  );
}

function distPointToSeg(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitRouteStopAt(sx: number, sy: number): RouteStopHit | null {
  if (!lastRoutePreview) return null;
  const hitR = 16;
  let best: RouteStopHit | null = null;
  let bestD = hitR * hitR;
  for (const stop of lastRoutePreview.stops) {
    const d = (stop.x - sx) ** 2 + (stop.y - sy) ** 2;
    if (d <= bestD) {
      bestD = d;
      best = stop;
    }
  }
  if (best) return best;
  let bestSeg: RouteStopHit | null = null;
  let bestSegD = 12;
  for (const seg of lastRoutePreview.segs) {
    const d = distPointToSeg(sx, sy, seg.x1, seg.y1, seg.x2, seg.y2);
    if (d <= bestSegD) {
      bestSegD = d;
      bestSeg = lastRoutePreview.stops[seg.stopIndex] ?? null;
    }
  }
  return bestSeg;
}

/** Static star field + void (regenerated only when canvas size changes). */
let starFieldCache: { w: number; h: number; canvas: HTMLCanvasElement } | null =
  null;

function getStarField(w: number, h: number): HTMLCanvasElement {
  if (starFieldCache && starFieldCache.w === w && starFieldCache.h === h) {
    return starFieldCache.canvas;
  }
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const sctx = c.getContext("2d")!;
  sctx.fillStyle = "#050814";
  sctx.fillRect(0, 0, w, h);
  sctx.fillStyle = "rgba(255,255,255,0.4)";
  for (let i = 0; i < 120; i++) {
    const x = ((i * 97) % w) + (i % 7);
    const y = ((i * 53) % h) + (i % 11);
    sctx.fillRect(x, y, i % 6 === 0 ? 2 : 1, i % 6 === 0 ? 2 : 1);
  }
  starFieldCache = { w, h, canvas: c };
  return c;
}

/** Set once the travel dice exist (#378); avoids a TDZ on early redraws. */
let diceReposition: (() => void) | null = null;

function drawBoard(): void {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(getStarField(w, h), 0, 0);
  const cam = enhancedBoard.camera();
  if (!cam) {
    drawBoardScene(w, h);
    return;
  }
  // Enhanced Board (Beta, #371): one camera transform around the same draw calls.
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);
  drawBoardScene(w, h);
  ctx.restore();
  // Dice follow the live camera (#378) so a glide never drifts them onto the rocket.
  diceReposition?.();
}

function drawBoardScene(w: number, h: number): void {
  const board = state?.board ?? createV0Board();
  const { project, sun, scale } = boardProjector(board, w, h);
  lastProject = { project, board };
  lastRoutePreview = null;
  const cx = sun.x;
  const cy = sun.y;

  // Orbital rings (#101): legacy blue underlay + system bands + tinted dashes
  // Player can dim via Pilot Controls “Rings” slider (ringOpacityScale ≤ 1).
  const ringPx = board.rings.map((rNorm) => rNorm * scale);
  const ringMul = ringOpacityScale;
  const legacyA = ringPaintAlpha(RING_LEGACY_BLUE_ALPHA, ringMul);
  // Enhanced ambient (#376): very slow dash drift scaled by Rings; null in Classic.
  const amb = ambientActive() ? ambientT : null;
  ctx.lineDashOffset = amb === null ? 0 : -ringDriftOffset(amb, ringMul);
  if (legacyA > 0) {
    for (const r of ringPx) {
      strokeDashedRing(ctx, cx, cy, r, [110, 180, 255], legacyA, 1.5);
    }
  }
  // Bands outer→inner (Saturn…Mercury) so falloff meets next inner ring
  for (let i = board.rings.length - 1; i >= 0; i--) {
    const style = SYSTEM_RING_STYLES.find((s) => s.ringIndex === i);
    if (!style) continue;
    const rOuter = ringPx[i] ?? 0;
    const rInner =
      i === 0 ? (ringPx[0] ?? 0) * 0.35 : (ringPx[i - 1] ?? 0);
    fillRingBand(
      ctx,
      cx,
      cy,
      rOuter,
      rInner,
      style.rgb,
      ringPaintAlpha(RING_BAND_OUTER_ALPHA, ringMul),
      ringPaintAlpha(RING_BAND_INNER_ALPHA, ringMul),
    );
  }
  for (const style of SYSTEM_RING_STYLES) {
    const r = ringPx[style.ringIndex];
    if (r == null) continue;
    strokeDashedRing(
      ctx,
      cx,
      cy,
      r,
      style.rgb,
      ringPaintAlpha(RING_DASH_ALPHA, ringMul),
      1.75,
    );
  }
  ctx.lineDashOffset = 0;

  // sun
  const sunR = Math.max(18, 28 * (scale / 900));
  const shimmer = amb === null ? null : sunShimmer(amb);
  const grd = ctx.createRadialGradient(cx, cy, 3, cx, cy, sunR * 1.6 * (shimmer?.radius ?? 1));
  grd.addColorStop(0, "#fff8d0");
  grd.addColorStop(0.35, "#ffc857");
  grd.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(cx, cy, sunR * 1.6 * (shimmer?.radius ?? 1), 0, Math.PI * 2);
  if (shimmer) ctx.globalAlpha = Math.min(1, shimmer.alpha);
  ctx.fill();
  ctx.globalAlpha = 1;

  const nodes = nodeList(board);
  const px = (n: { x: number; y: number }) => project(n.x, n.y).x;
  const py = (n: { x: number; y: number }) => project(n.x, n.y).y;

  // Path edges — curved lanes (#99); thin cyan so roll highlight stays primary
  ctx.strokeStyle = laneStrokeStyle();
  ctx.lineWidth = LANE_STROKE_WIDTH;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  let laneEdgeIndex = 0;
  const edgeIndexByKey = new Map<string, number>();
  for (const node of nodes) {
    for (const nextId of node.next) {
      const to = board.nodes[nextId];
      if (!to) continue;
      const key = `${node.id}->${nextId}`;
      edgeIndexByKey.set(key, laneEdgeIndex);
      const pts = sampleLaneCurve(
        { x: px(node), y: py(node) },
        { x: px(to), y: py(to) },
        sun,
        laneEdgeIndex,
      );
      laneEdgeIndex += 1;
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x, pts[0]!.y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i]!.x, pts[i]!.y);
      }
      ctx.stroke();
    }
  }

  lastLanes = { edgeIndexByKey, sun, project, board };

  // Travel range preview (#15) — rocket-color curved lane + clickable landings
  if (state && humanRoutePreviewReady()) {
    const p = currentPlayer(state);
    const total = state.lastRoll!.total;
    const path = walkMovePath(
      state.board,
      p.position,
      total,
      effectiveMoveDirection(state, p),
    );
    const startNode = board.nodes[p.position];
    const nodePoly: { x: number; y: number }[] = [];
    if (startNode) nodePoly.push({ x: px(startNode), y: py(startNode) });
    for (const fr of path.frames) {
      const n = board.nodes[fr.nodeId];
      if (n) nodePoly.push({ x: px(n), y: py(n) });
    }
    // Match board lane curvature; start edge index from first hop if known
    let startEdge = 0;
    if (startNode && path.frames[0]) {
      const k = `${startNode.id}->${path.frames[0].nodeId}`;
      startEdge = edgeIndexByKey.get(k) ?? 0;
    }
    const poly = sampleLanePolyline(nodePoly, sun, startEdge);
    const stops: RouteStopHit[] = [];
    for (let i = 0; i < path.stops.length; i++) {
      const nodeId = path.stops[i]!;
      const n = board.nodes[nodeId];
      if (!n) continue;
      const moveSteps = i + 1;
      const breakSpaces = total - moveSteps;
      const breakFuel = effectiveBreakFuelCost(p.freeBreakPending, breakSpaces);
      stops.push({
        stopIndex: i,
        nodeId,
        moveSteps,
        breakSpaces,
        breakFuel,
        affordable: p.fuel + 1e-9 >= breakFuel,
        x: px(n),
        y: py(n),
      });
    }
    const segs: RouteSegHit[] = [];
    let prevX = startNode ? px(startNode) : 0;
    let prevY = startNode ? py(startNode) : 0;
    for (const stop of stops) {
      segs.push({
        stopIndex: stop.stopIndex,
        x1: prevX,
        y1: prevY,
        x2: stop.x,
        y2: stop.y,
      });
      prevX = stop.x;
      prevY = stop.y;
    }
    lastRoutePreview = {
      color: p.color,
      selectedBreak: state.breakSpaces,
      total,
      stops,
      segs,
      poly,
    };

    if (poly.length >= 2) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.28;
      // ~¾ of original thickness (was 7 / 2.25) — playtest #15
      ctx.lineWidth = 5.25;
      ctx.beginPath();
      ctx.moveTo(poly[0]!.x, poly[0]!.y);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i]!.x, poly[i]!.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(poly[0]!.x, poly[0]!.y);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i]!.x, poly[i]!.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    const selBreak = state.breakSpaces;
    for (const stop of stops) {
      const isSel = stop.breakSpaces === selBreak;
      const isHover = routeHoverStop === stop.stopIndex;
      const rr = isHover || isSel ? 7 : 4.5;
      ctx.beginPath();
      ctx.arc(stop.x, stop.y, rr, 0, Math.PI * 2);
      if (!stop.affordable) {
        ctx.fillStyle = "rgba(80,80,90,0.55)";
        ctx.strokeStyle = "rgba(140,140,150,0.7)";
      } else {
        ctx.fillStyle = isSel || isHover ? p.color : "rgba(10,14,28,0.85)";
        ctx.strokeStyle = p.color;
      }
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.fill();
      ctx.stroke();
    }

    if (routeHoverStop !== null) {
      const hs = stops.find((s) => s.stopIndex === routeHoverStop);
      const seg = hs ? segs[hs.stopIndex] : undefined;
      if (hs && seg) {
        const costTxt = !hs.affordable
          ? `Break −${hs.breakSpaces} · need ${hs.breakFuel} fuel`
          : hs.breakSpaces === 0
            ? `Full roll · ${hs.moveSteps} spaces · 0 fuel`
            : hs.breakFuel === 0 && p.freeBreakPending
              ? `Break −${hs.breakSpaces} · FREE (M&Ms)`
              : `Break −${hs.breakSpaces} · ${hs.breakFuel} fuel`;
        const mx = (seg.x1 + hs.x) / 2;
        const my = (seg.y1 + hs.y) / 2 - 14;
        ctx.save();
        ctx.font = "bold 11px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const tw = ctx.measureText(costTxt).width + 14;
        const th = 18;
        const bx = Math.max(tw / 2 + 4, Math.min(w - tw / 2 - 4, mx));
        const by = Math.max(th / 2 + 4, Math.min(h - th / 2 - 4, my));
        ctx.fillStyle = "rgba(8,12,24,0.92)";
        ctx.strokeStyle = hs.affordable ? p.color : "rgba(255,107,122,0.85)";
        ctx.lineWidth = 1.5;
        const rx = tw / 2;
        const ry = th / 2;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(bx - rx, by - ry, tw, th, 6);
        } else {
          ctx.rect(bx - rx, by - ry, tw, th);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hs.affordable ? "#e8eefc" : "#ff9aa5";
        ctx.fillText(costTxt, bx, by);
        ctx.restore();
      }
    }
  }

  const highlight = new Set(Object.values(visualNode));
  const warpMode =
    !!state &&
    state.phase === "await_action" &&
    !animating &&
    currentPlayer(state).agent === "human" &&
    currentPlayer(state).warpCharges > 0 &&
    getLegalActions(state).warp;

  for (const node of nodes) {
    const x = px(node);
    const y = py(node);
    const baseR = bodyRadius(node);

    if (warpMode && node.id !== currentPlayer(state!).position) {
      ctx.beginPath();
      ctx.arc(x, y, baseR + 12, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(120, 220, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (highlight.has(node.id)) {
      ctx.beginPath();
      ctx.arc(x, y, baseR + 10, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,200,87,0.95)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    const ownerId = state?.owners[node.id];
    const owner = ownerId
      ? state?.players.find((p) => p.id === ownerId)
      : undefined;
    if (owner) {
      drawClaimHalo(ctx, x, y, baseR, owner.color);
    }

    const r = drawBodyIcon(ctx, node, x, y);

    if (state?.stations[node.id]) {
      drawFuelDepotIcon(ctx, x + r * 0.55, y - r * 0.55);
    }

    ctx.font = "bold 11px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    let label = node.kind === "space" ? "" : node.name;
    if (label && owner) label = `${label} · ${rocketTitle(owner)}`;
    const ly = Math.min(h - 4, y + r + 6);
    const lx = Math.max(4, Math.min(w - 4, x));
    if (label) {
      ctx.strokeStyle = "rgba(5,8,20,0.9)";
      ctx.lineWidth = 3;
      ctx.strokeText(label, lx, ly);
      ctx.fillStyle = owner ? owner.color : "rgba(232,238,252,0.96)";
      ctx.fillText(label, lx, ly);
    }
  }

  if (enhancedBoard.enabled()) drawHopFxUnder(ctx, hopFx, 10);

  if (state) {
    const groups = new Map<string, typeof state.players>();
    for (const pl of state.players) {
      if (pl.eliminated) continue;
      if (hopFx.pose[pl.id]) continue; // drawn below with its hop pose
      const pos = shipNodeId(pl.id, pl.position);
      const list = groups.get(pos) ?? [];
      list.push(pl);
      groups.set(pos, list);
    }
    // Enhanced (#375): spotlight the rocket on turn, dim the rest. Null in Classic.
    const spot = enhancedBoard.enabled() && state.phase !== "game_over"
      ? currentPlayer(state).id
      : null;
    const reduced = prefersReducedMotion();
    const bob = spot !== null && bobOn ? bobOffset(performance.now()) : 0;
    for (const [pos, ships] of groups) {
      const node = board.nodes[pos];
      if (!node) continue;
      ships.forEach((pl, i) => {
        const ang = (i / Math.max(ships.length, 1)) * Math.PI * 2;
        const x = px(node) + Math.cos(ang) * 18;
        const y = py(node) + Math.sin(ang) * 18;
        const moving = visualNode[pl.id] !== undefined;
        const look = rocketLook(pl.id, spot, reduced);
        if (spot === null) {
          drawRocketToken(ctx, x, y, pl.color, moving);
          return;
        }
        if (look.spotlight) drawSpotlight(ctx, x, y, pl.color, look.staticRing);
        ctx.save();
        ctx.globalAlpha = look.alpha;
        drawRocketToken(ctx, x, y + (look.spotlight ? bob : 0), pl.color, moving);
        ctx.restore();
      });
    }
    // Enhanced arc hop (#373): posed ships (lift, nose along travel, squash).
    for (const pl of state.players) {
      const pose = hopFx.pose[pl.id];
      if (!pose || pl.eliminated) continue;
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.rot);
      ctx.scale(pose.across, pose.along);
      if (spot !== null) ctx.globalAlpha = rocketLook(pl.id, spot, reduced).alpha;
      drawRocketToken(ctx, 0, 0, pl.color, true);
      ctx.restore();
    }
  }
}

// —— Enhanced Board (Beta) (#371) ——
const enhancedBoard = createEnhancedBoard({
  canvas,
  stage: document.getElementById("board-stage") as HTMLElement,
  recenterBtn: document.getElementById("board-recenter") as HTMLElement,
  redraw: () => drawBoard(),
  animMs,
});

// —— Enhanced ambient life, Journey cues, milestones (#376). ——
function ambientActive(): boolean {
  return enhancedBoard.enabled() && !prefersReducedMotion();
}
function boardOnScreen(): boolean {
  return (
    enhancedBoard.enabled() &&
    homeRoot.classList.contains("hidden") &&
    arcadeRoot.classList.contains("hidden") &&
    labRoot.classList.contains("hidden") &&
    canvas.getClientRects().length > 0
  );
}
const AMBIENT_FRAME_MS = 33; // ~30 fps is plenty for a slow shimmer
let ambientLast = 0;
const ambientLoop = createAmbientLoop({
  raf: (cb) => requestAnimationFrame(cb),
  caf: (h) => cancelAnimationFrame(h),
  tabHidden: () => document.visibilityState === "hidden",
  boardVisible: boardOnScreen,
  reducedMotion: prefersReducedMotion,
  onFrame: (t) => {
    const dt = ambientLast ? Math.min(100, Math.max(0, t - ambientLast)) : 0;
    if (ambientLast && dt < AMBIENT_FRAME_MS) return; // too soon: keep the last stamp
    ambientLast = t;
    ambientT += dt;
    drawBoard();
  },
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") ambientLast = 0; // no dt spike on resume
  ambientLoop.sync();
});
{
  const obs = new MutationObserver(() => ambientLoop.sync());
  for (const el of [homeRoot, arcadeRoot, labRoot]) {
    obs.observe(el, { attributes: true, attributeFilter: ["class"] });
  }
  try {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", () => {
      ambientLoop.sync();
      milestoneFx.clear();
      drawBoard();
    });
  } catch {
    /* no matchMedia */
  }
}

/** Enhanced-only synthesized cue + its haptic; sound/haptic toggles gate inside cue(). */
function journeyCue(name: JourneyCueName): void {
  if (!enhancedBoard.enabled()) return;
  cue(name, JOURNEY_CUE_HAPTIC[name]);
}
function cueDeltas(d: BoardDeltas, when: "depart" | "arrive", s: GameState): void {
  if (!enhancedBoard.enabled()) return;
  const human = s.players.find((p) => p.agent === "human")?.id ?? null;
  for (const c of deltaCues(d, when, human)) journeyCue(c);
}
/** Rotation (full loop home): chime + Earth flourish. Called at the arrival beat. */
function playRotationFlourish(before: GameState, after: GameState): void {
  if (!enhancedBoard.enabled()) return;
  const rot = completedRotation(before, after);
  if (!rot) return;
  const color = after.players.find((p) => p.id === rot.playerId)?.color ?? "#ffc857";
  journeyCue("rotationChime");
  milestoneFx.flourish(
    EARTH_NODE_ID,
    flourishPlan(animMs, prefersReducedMotion(), animSpeed === "instant"),
    color,
  );
}

// —— Enhanced travel dice (#378): reuse duel die art/animation on the stage. ——
const boardStageEl = document.getElementById("board-stage") as HTMLElement;
/** Stage-relative rects overlays must keep clear of (controls, telemetry, toggle). */
function stageAvoidRects(
  rel: (el: Element | null) => Rect | null,
  extra: string[] = [],
): Rect[] {
  return [
    "#btn-roll",
    "#btn-end",
    "#btn-handbook-header",
    "#telemetry",
    ".board-mode-field",
    "#board-recenter",
    ...extra,
  ]
    .map((q) => rel(document.querySelector(q)))
    .filter((r): r is Rect => r !== null);
}
const travelDice = createTravelDice({
  stage: boardStageEl,
  plan: () =>
    dicePlan(animMs, prefersReducedMotion(), animSpeed === "instant"),
  setDie: (el, v, rolling) => setDie(el, v, rolling),
  animate: (a, b, final, shouldStop) =>
    animateDicePair(a, b, final, { shouldStop, silent: true }),
  place: () => {
    const sr = boardStageEl.getBoundingClientRect();
    if (sr.width <= 0 || sr.height <= 0) return null;
    const rel = (el: Element | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
    };
    const avoid = stageAvoidRects(rel);
    let rocket: { x: number; y: number } | null = null;
    let scale = 1;
    let rockets = 1;
    const cur = state ? currentPlayer(state) : null;
    if (cur && lastProject) {
      const node = lastProject.board.nodes[shipNodeId(cur.id, cur.position)];
      if (node) {
        const bp = lastProject.project(node.x, node.y);
        const cam = enhancedBoard.camera();
        const cp = cam
          ? boardToScreen(cam, bp.x, bp.y, canvas.width, canvas.height)
          : bp;
        const cr = canvas.getBoundingClientRect();
        const css = cr.width / canvas.width;
        rocket = {
          x: cr.left - sr.left + cp.x * css,
          y: cr.top - sr.top + cp.y * (cr.height / canvas.height),
        };
        scale = css * (cam ? cam.zoom : 1);
        rockets = state!.players.filter(
          (q) => !q.eliminated && shipNodeId(q.id, q.position) === shipNodeId(cur.id, cur.position),
        ).length;
      }
    }
    return {
      stage: { w: sr.width, h: sr.height },
      rocket,
      scale,
      rockets,
      phonePortrait: !!window.matchMedia?.(
        "(max-width: 420px) and (orientation: portrait)",
      ).matches,
      avoid,
    };
  },
});
// —— Enhanced delta chips + space reactions (#374). ——
const fxDeferred = createFxDeferrer();
const deltaFx = createDeltaFx({
  stage: boardStageEl,
  fmtMoney: formatMoney,
  plan: () => fxPlan(animMs, prefersReducedMotion(), animSpeed === "instant"),
  avoid: () => {
    const sr = boardStageEl.getBoundingClientRect();
    const rel = (el: Element | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
    };
    return stageAvoidRects(rel, [".travel-dice"]);
  },
  anchorOf: (nodeId): FxAnchor | null => {
    const at = stagePointOf(nodeId);
    return at ? { ...at, rockets: 0 } : null;
  },
});
/** Node centre in stage CSS px + drawn scale (camera zoom * canvas->CSS). */
function stagePointOf(nodeId: string): { x: number; y: number; scale: number } | null {
  if (!lastProject) return null;
  const node = lastProject.board.nodes[nodeId];
  if (!node) return null;
  const sr = boardStageEl.getBoundingClientRect();
  const cr = canvas.getBoundingClientRect();
  if (sr.width <= 0 || cr.width <= 0) return null;
  const bp = lastProject.project(node.x, node.y);
  const cam = enhancedBoard.camera();
  const cp = cam ? boardToScreen(cam, bp.x, bp.y, canvas.width, canvas.height) : bp;
  const css = cr.width / canvas.width;
  return {
    x: cr.left - sr.left + cp.x * css,
    y: cr.top - sr.top + cp.y * (cr.height / canvas.height),
    scale: css * (cam ? cam.zoom : 1),
  };
}
const milestoneFx = createMilestoneFx({ stage: boardStageEl, anchorOf: stagePointOf });
/** Chips/reactions options: rocket counts + colors read from `s` (no mutation). */
function fxShowOpts(s: GameState, when: "depart" | "arrive") {
  return {
    when,
    rocketsAt: (nodeId: string) =>
      s.players.filter((q) => !q.eliminated && q.position === nodeId).length,
    colorOf: (id: string) => s.players.find((q) => q.id === id)?.color ?? "#9fb0d0",
    systemName: (id: string) => SYSTEMS[id as SystemId]?.name ?? id,
  };
}
// —— Enhanced turn spotlight, handoff banner, vignette, bob (#375). ——
/** Active-rocket bob while a human waits to Roll (read by drawBoardScene). */
let bobOn = false;
let bobRaf = 0;
let lastTurnKey = "";
const turnOverlays = createTurnOverlays({
  stage: boardStageEl,
  place: () => {
    const sr = boardStageEl.getBoundingClientRect();
    if (sr.width <= 0 || sr.height <= 0) return null;
    const rel = (el: Element | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
    };
    const extra = [".travel-dice", ".delta-fx .fx-box", ".delta-fx .fx-ring"].flatMap((q) =>
      Array.from(document.querySelectorAll(q)).map((e) => rel(e)),
    );
    const avoid = [...stageAvoidRects(rel), ...extra].filter((r): r is Rect => r !== null);
    const sp = state ? stagePointOf(shipNodeId(currentPlayer(state).id, currentPlayer(state).position)) : null;
    return {
      stage: { w: sr.width, h: sr.height },
      rocket: sp ? { x: sp.x, y: sp.y } : null,
      scale: sp ? sp.scale : 1,
      rockets: 1,
      phonePortrait: !!window.matchMedia?.("(max-width: 420px) and (orientation: portrait)").matches,
      avoid,
    };
  },
});
function bobLoop(): void {
  bobRaf = 0;
  if (!bobOn) return;
  drawBoard();
  bobRaf = requestAnimationFrame(bobLoop);
}
function turnFxReset(): void {
  turnOverlays.clear();
  lastTurnKey = "";
  if (bobRaf) cancelAnimationFrame(bobRaf);
  bobRaf = 0;
  if (bobOn) {
    bobOn = false;
    drawBoard();
  }
}
/** Called after each render / toggle: reads current player from state, never mutates it. */
function syncTurnSpotlight(): void {
  if (!enhancedBoard.enabled() || !state) {
    turnFxReset();
    return;
  }
  const p = currentPlayer(state);
  // Handoff banner: once per seat turn, plays over existing time (never awaited).
  const key = turnKey(state.gameTurn, p.id);
  if (key !== lastTurnKey) {
    lastTurnKey = key;
    const plan = planHandoff({
      speed: animSpeed,
      reducedMotion: prefersReducedMotion(),
      animMs,
      alreadyAnnounced: false,
      skipSeat: p.eliminated || state.phase === "game_over",
    });
    turnOverlays.showBanner(handoffText(rocketTitle(p)), p.color, p.id, plan);
  }
  // Vignette: duel, ledger card and auction only.
  const open = (el: HTMLElement) => !el.classList.contains("hidden");
  turnOverlays.setVignette(
    vignetteVisible({
      enabled: true,
      duelOpen: open(duelRoot),
      announceOpen: open(announceRoot),
      auctionOpen: open(auctionRoot),
    }),
    animMs(FADE_BASE_MS),
  );
  // Waiting bob for the human rocket before Roll.
  const next = bobActive({
    enabled: true,
    humanActive: p.agent === "human" && !p.eliminated,
    awaitingRoll: state.phase === "await_action" && getLegalActions(state).roll,
    busy: animating,
    reducedMotion: prefersReducedMotion(),
    speed: animSpeed,
  });
  if (next !== bobOn) {
    bobOn = next;
    if (next && !bobRaf) bobRaf = requestAnimationFrame(bobLoop);
    else if (!next) {
      if (bobRaf) cancelAnimationFrame(bobRaf);
      bobRaf = 0;
      drawBoard();
    }
  }
}
for (const el of [duelRoot, announceRoot, auctionRoot]) {
  new MutationObserver(() => syncTurnSpotlight()).observe(el, {
    attributes: true,
    attributeFilter: ["class"],
  });
}
diceReposition = () => {
  if (travelDice.active()) travelDice.reposition();
  if (deltaFx.active()) deltaFx.reposition();
  if (turnOverlays.bannerActive()) turnOverlays.reposition();
  if (milestoneFx.active()) milestoneFx.reposition();
};
const boardModeToggle = document.getElementById(
  "board-mode-toggle",
) as HTMLInputElement | null;
if (boardModeToggle) {
  boardModeToggle.checked = enhancedBoard.enabled();
  boardModeToggle.addEventListener("change", () => {
    enhancedBoard.setMode(boardModeToggle.checked ? "enhanced" : "classic");
    if (!enhancedBoard.enabled()) {
      travelDice.clear(); // dice vanish immediately
      clearAllFx(); // chips/reactions too, incl. pending (#374)
    }
    ambientLoop.sync(); // #376: start/stop with Enhanced
    syncTurnSpotlight(); // enable: spotlight + banner; disable: already cleared (#375)
    eventFramed = null; // camera already reset by setMode (#379)
  });
}

// —— Board pick (hover inspect + path land #15 + King's Quest warp) ——
function canvasBoardCoords(
  clientX: number,
  clientY: number,
): { sx: number; sy: number } | null {
  if (!lastProject) return null;
  const rect = canvas.getBoundingClientRect();
  const b = enhancedBoard.screenToBoard(
    (clientX - rect.left) * (canvas.width / rect.width),
    (clientY - rect.top) * (canvas.height / rect.height),
  );
  return { sx: b.x, sy: b.y };
}

function hitNodeAt(sx: number, sy: number): string | null {
  if (!lastProject) return null;
  const { project, board } = lastProject;
  let best: { id: string; d: number } | null = null;
  for (const node of nodeList(board)) {
    const p = project(node.x, node.y);
    const d = (p.x - sx) ** 2 + (p.y - sy) ** 2;
    const hitR = bodyRadius(node) + 14;
    if (d <= hitR * hitR && (!best || d < best.d)) best = { id: node.id, d };
  }
  return best?.id ?? null;
}

function humanWarpReady(): boolean {
  if (!state || animating) return false;
  const p = currentPlayer(state);
  if (p.agent !== "human" || state.phase !== "await_action") return false;
  return p.warpCharges > 0 && getLegalActions(state).warp;
}

/** Click/tap a path stop: set break and move (land). */
async function landOnRouteStop(stop: RouteStopHit): Promise<void> {
  if (!state || !humanRoutePreviewReady()) return;
  if (!stop.affordable) {
    pushUiFlash(
      `Need ${stop.breakFuel} fuel to break −${stop.breakSpaces} spaces`,
    );
    return;
  }
  routeHoverStop = null;
  await act({ type: "set_break", spaces: stop.breakSpaces });
  if (!state || state.phase !== "await_move") return;
  await act({ type: "move" });
}

/** Brief feedback when path land is blocked (no log spam). */
function pushUiFlash(msg: string): void {
  const el = document.getElementById("path-flash");
  if (el) {
    el.textContent = msg;
    el.classList.remove("hidden");
    window.setTimeout(() => el.classList.add("hidden"), 2200);
    return;
  }
  // Fallback: break-cost line
  breakCostEl.textContent = msg;
  breakCostEl.classList.add("break-cost-warn");
  window.setTimeout(() => breakCostEl.classList.remove("break-cost-warn"), 2200);
}

canvas.addEventListener("mousemove", (ev) => {
  if (!lastProject || !state) {
    bodyTooltip.classList.add("hidden");
    canvas.style.cursor = "default";
    if (routeHoverStop !== null) {
      routeHoverStop = null;
      drawBoard();
    }
    return;
  }
  const coords = canvasBoardCoords(ev.clientX, ev.clientY);
  if (!coords) {
    bodyTooltip.classList.add("hidden");
    return;
  }
  const { sx, sy } = coords;

  // Path segment hover first — break cost on line, not body tooltip (#15)
  const routeHit = humanRoutePreviewReady() ? hitRouteStopAt(sx, sy) : null;
  const nextHover = routeHit?.stopIndex ?? null;
  if (nextHover !== routeHoverStop) {
    routeHoverStop = nextHover;
    drawBoard();
  }
  if (routeHit) {
    bodyTooltip.classList.add("hidden");
    canvas.style.cursor = routeHit.affordable ? "pointer" : "not-allowed";
    return;
  }

  const bestId = hitNodeAt(sx, sy);
  const warpOn = humanWarpReady();
  canvas.style.cursor =
    warpOn && bestId && bestId !== currentPlayer(state).position
      ? "pointer"
      : warpOn
        ? "crosshair"
        : "default";
  if (!bestId) {
    bodyTooltip.classList.add("hidden");
    return;
  }
  const viewer =
    state.players.find((p) => p.agent === "human") ?? currentPlayer(state);
  const info = inspectBody(state, bestId, viewer);
  const warpHint =
    warpOn && bestId !== currentPlayer(state).position
      ? `<div class="tip-line hot">Click to WARP here</div>`
      : "";
  bodyTooltip.innerHTML = `<h4>${info.title}</h4>${warpHint}${info.lines
    .map((l) => {
      const hot =
        /Owner|MONOPOLY|BUY|FERAL|Leave fuel|Rent|depot/i.test(l);
      return `<div class="tip-line${hot ? " hot" : ""}">${l}</div>`;
    })
    .join("")}`;
  bodyTooltip.classList.remove("hidden");
  const pad = 12;
  let left = ev.clientX + 16;
  let top = ev.clientY + 16;
  const tw = 300;
  const th = 220;
  if (left + tw > window.innerWidth - pad) left = ev.clientX - tw - 8;
  if (top + th > window.innerHeight - pad) top = ev.clientY - th - 8;
  bodyTooltip.style.left = `${left}px`;
  bodyTooltip.style.top = `${top}px`;
});
canvas.addEventListener("mouseleave", () => {
  bodyTooltip.classList.add("hidden");
  canvas.style.cursor = "default";
  if (routeHoverStop !== null) {
    routeHoverStop = null;
    drawBoard();
  }
});

canvas.addEventListener("click", (ev) => {
  if (enhancedBoard.consumeSuppressedClick()) return;
  if (!state || animating) return;
  const coords = canvasBoardCoords(ev.clientX, ev.clientY);
  if (!coords) return;

  // Charter alert board picks (#107)
  const pc = state.pendingCharterChoice;
  if (pc) {
    const chooser = state.players.find((x) => x.id === pc.chooserId);
    if (chooser?.agent === "human") {
      const id = hitNodeAt(coords.sx, coords.sy);
      if (!id) return;
      if (pc.kind === "olbers_station" && isOlbersStation(id)) {
        void act({ type: "charter_olbers", stationId: id });
        return;
      }
      if (
        pc.kind === "blockchain_steal" &&
        stealableClaims(state, chooser.id).includes(id)
      ) {
        void act({ type: "charter_steal", nodeId: id });
        return;
      }
      return;
    }
  }

  if (humanRoutePreviewReady()) {
    const stop = hitRouteStopAt(coords.sx, coords.sy);
    if (stop) {
      void landOnRouteStop(stop);
      return;
    }
  }

  if (!humanWarpReady()) return;
  const id = hitNodeAt(coords.sx, coords.sy);
  if (!id) return;
  if (id === currentPlayer(state).position) return;
  void act({ type: "warp", destination: id });
});



function onShellResize(): void {
  resizeLog();
  drawBoard();
}

window.addEventListener("resize", onShellResize);
window.addEventListener("orientationchange", () => {
  window.setTimeout(onShellResize, 200);
});
window.visualViewport?.addEventListener("resize", onShellResize);

/** iPad WKWebView / home-screen: shell classes for layout. */
(function markNativeShell(): void {
  try {
    const proto =
      typeof location !== "undefined" ? location.protocol : "";
    // file:// (legacy) or heliopoly:// (iOS custom scheme — ES modules work there)
    const native =
      proto === "file:" ||
      proto === "heliopoly:" ||
      (typeof navigator !== "undefined" &&
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const coarse =
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(pointer: coarse)").matches;
    if (native) {
      document.documentElement.classList.add("native-shell");
    }
    if (coarse) document.documentElement.classList.add("touch-ui");
  } catch {
    /* ignore */
  }
})();

setSetupCollapsed(false);
drawBoard();
renderSide();
// Second pass: header is laid out, then squish board under Lab/Ops chrome (#83)
requestAnimationFrame(() => {
  onShellResize();
  requestAnimationFrame(onShellResize);
});
