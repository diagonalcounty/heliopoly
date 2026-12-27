/**
 * Motor Works simulation (#391 / #393).
 * Pure, headless, deterministic. No DOM, no timers, no Math.random.
 * Every function returns a new state and never mutates its input.
 *
 * createInitialState() defaults to Standard so #391/#392 numbers stay identical.
 * The Start Screen preselects Quick and passes that speed in.
 */

import {
  MAIN_EVENT_PROGRESS,
  MARATHON_EVENT_PROGRESS,
  canChooseEventOption,
  decisionEvent,
  eventCostsWaived,
  eventOption,
  type EventKind,
  type EventOptionId,
  type PendingEvent,
} from "./events";

export const START_YEAR = 2002;
export const AP_PER_QUARTER = 2;
export const START_BUDGET = 100;
export const INCOME_PER_QUARTER = 15;
export const START_THRUST = 20;
export const START_FLOW = 20;
export const START_RELIABILITY = 80;
export const GAUGE_MIN = 0;
export const GAUGE_MAX = 100;
export const SAFE_RELIABILITY = 40;
export const MAX_DELETIONS_PER_ERA = 3;
export const DELETION_PROGRESS_BONUS = 5;
export const ERA5_BENCHMARK_QUARTER = 97;

export type GameSpeed = "quick" | "standard" | "marathon";
export type EraId = 1 | 2 | 3 | 4 | 5;
export type RunPhase = "playing" | "victory";
export type FiveStepGrade = "A" | "B" | "C" | "D" | "F";
export type FireOutcome = "clean" | "close" | "blowup" | "qualify";
export type ChainStep = 0 | 1 | 2 | 3 | 4;

export const LEAN_STREAK_BUILD_BONUS = 1;
export const OVERDRIVE_BUILD_BONUS = 10;
export const OVERDRIVE_THRUST_BONUS = 8;
export const PUSH_HARDER_RELIABILITY_COST = 10;
export const PUSH_HARDER_BUILD_SURGE = 12;
export const CLOSE_CALL_RELIABILITY_BAND = 15;
export const LINE_JAM_FLOW_FLOOR = 1;
export const AUTOMATE_JAM_FLOW_HIT = 4;
export const QUICK_STRONG_RUN_MIN_QUARTERS = 10;
export const QUICK_STRONG_RUN_MAX_QUARTERS = 12;

export interface SpeedParams {
  id: GameSpeed;
  label: string;
  apPerQuarter: number;
  eraBuildCost: number;
  startBudget: number;
  incomePerQuarter: number;
  safeReliability: number;
  marathonExtras: boolean;
}

export const SPEEDS: Record<GameSpeed, SpeedParams> = {
  quick: {
    id: "quick",
    label: "Quick",
    apPerQuarter: 3,
    eraBuildCost: 0.7,
    startBudget: 120,
    incomePerQuarter: 20,
    safeReliability: 35,
    marathonExtras: false,
  },
  standard: {
    id: "standard",
    label: "Standard",
    apPerQuarter: 2,
    eraBuildCost: 1.0,
    startBudget: 100,
    incomePerQuarter: 15,
    safeReliability: 40,
    marathonExtras: false,
  },
  marathon: {
    id: "marathon",
    label: "Marathon",
    apPerQuarter: 2,
    eraBuildCost: 1.6,
    startBudget: 80,
    incomePerQuarter: 10,
    safeReliability: 50,
    marathonExtras: true,
  },
};

export const DEFAULT_SIM_SPEED: GameSpeed = "standard";
export const DEFAULT_UI_SPEED: GameSpeed = "quick";

export type ActionCardId =
  | "resources"
  | "factory"
  | "question"
  | "simplify"
  | "accelerate"
  | "automate";

export type PartId = 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18;

export interface EraBenchmark {
  era: EraId;
  motor: string;
  spacexDate: string;
  benchmarkQuarterIndex: number;
  thrustMin: number;
  flowMin: number;
  reliabilityMin: number;
  figLabel: string;
}

export interface PartDef {
  id: PartId;
  name: string;
  optional: boolean;
}

export interface FiveStepTally {
  question: number;
  deleted: number;
  simplify: number;
  accelerate: number;
  automate: number;
  lockedInWaste: number;
}

export interface MotorWorksState {
  speed: GameSpeed;
  quarterIndex: number;
  ap: number;
  budget: number;
  thrust: number;
  flow: number;
  reliability: number;
  progress: number;
  era: EraId;
  motorsBuilt: number;
  rud: boolean;
  deletedParts: PartId[];
  qualificationQuarters: Partial<Record<EraId, number>>;
  phase: RunPhase;
  fiveStep: FiveStepTally;
  firedMainEvents: EraId[];
  firedMarathonEvents: EraId[];
  pendingEvent: PendingEvent | null;
  leanStreak: number;
  stepChain: ChainStep;
  lineJam: boolean;
  lastFireOutcome: FireOutcome | null;
  partsDeletedTotal: number;
  fewestParts: number;
  overdriveFlash: boolean;
}

export const ERAS: readonly EraBenchmark[] = [
  {
    era: 1,
    motor: "Merlin 1A",
    spacexDate: "Q1 2006",
    benchmarkQuarterIndex: 16,
    thrustMin: 30,
    flowMin: 30,
    reliabilityMin: 50,
    figLabel: "FIG. 1 · MERLIN 1A",
  },
  {
    era: 2,
    motor: "Merlin 1D",
    spacexDate: "Q3 2013",
    benchmarkQuarterIndex: 46,
    thrustMin: 45,
    flowMin: 45,
    reliabilityMin: 50,
    figLabel: "FIG. 2 · MERLIN 1D",
  },
  {
    era: 3,
    motor: "Raptor 1",
    spacexDate: "Q3 2019",
    benchmarkQuarterIndex: 70,
    thrustMin: 60,
    flowMin: 60,
    reliabilityMin: 55,
    figLabel: "FIG. 3 · RAPTOR 1",
  },
  {
    era: 4,
    motor: "Raptor 2",
    spacexDate: "Q1 2022",
    benchmarkQuarterIndex: 80,
    thrustMin: 75,
    flowMin: 70,
    reliabilityMin: 55,
    figLabel: "FIG. 4 · RAPTOR 2",
  },
  {
    era: 5,
    motor: "Raptor 3",
    spacexDate: "Q2 2026",
    benchmarkQuarterIndex: 97,
    thrustMin: 85,
    flowMin: 85,
    reliabilityMin: 60,
    figLabel: "FIG. 5 · RAPTOR 3",
  },
] as const;

export const PARTS: readonly PartDef[] = [
  { id: 10, name: "injector", optional: false },
  { id: 11, name: "sensor bracket", optional: true },
  { id: 12, name: "turbopump", optional: false },
  { id: 13, name: "extra heat shield", optional: true },
  { id: 14, name: "combustion chamber", optional: false },
  { id: 15, name: "nozzle", optional: false },
  { id: 16, name: "redundant valve", optional: true },
  { id: 17, name: "extra instrumentation line", optional: true },
  { id: 18, name: "thrust mount", optional: false },
] as const;

export const OPTIONAL_PART_IDS: readonly PartId[] = [11, 13, 16, 17];
export const REQUIRED_PART_IDS: readonly PartId[] = [10, 12, 14, 15, 18];

const PART_BY_ID: ReadonlyMap<PartId, PartDef> = new Map(
  PARTS.map((part) => [part.id, part]),
);

function clampGauge(n: number): number {
  if (n < GAUGE_MIN) return GAUGE_MIN;
  if (n > GAUGE_MAX) return GAUGE_MAX;
  return n;
}

function cloneState(state: MotorWorksState): MotorWorksState {
  return {
    speed: state.speed,
    quarterIndex: state.quarterIndex,
    ap: state.ap,
    budget: state.budget,
    thrust: state.thrust,
    flow: state.flow,
    reliability: state.reliability,
    progress: state.progress,
    era: state.era,
    motorsBuilt: state.motorsBuilt,
    rud: state.rud,
    deletedParts: state.deletedParts.slice(),
    qualificationQuarters: { ...state.qualificationQuarters },
    phase: state.phase,
    fiveStep: { ...state.fiveStep },
    firedMainEvents: state.firedMainEvents.slice(),
    firedMarathonEvents: state.firedMarathonEvents.slice(),
    pendingEvent: state.pendingEvent ? { ...state.pendingEvent } : null,
    leanStreak: state.leanStreak ?? 0,
    stepChain: (state.stepChain ?? 0) as ChainStep,
    lineJam: !!state.lineJam,
    lastFireOutcome: state.lastFireOutcome ?? null,
    partsDeletedTotal: state.partsDeletedTotal ?? 0,
    fewestParts: state.fewestParts ?? PARTS.length,
    overdriveFlash: !!state.overdriveFlash,
  };
}

export function isGameSpeed(value: string): value is GameSpeed {
  return value === "quick" || value === "standard" || value === "marathon";
}

export function speedParams(speed: GameSpeed): SpeedParams {
  return SPEEDS[speed];
}

export function speedParamsOf(state: MotorWorksState): SpeedParams {
  return SPEEDS[state.speed] ?? SPEEDS.standard;
}

/** Scale a positive era-build gain by the speed cost multiplier. */
export function effectiveProgressGain(
  baseGain: number,
  costMultiplier: number,
): number {
  if (baseGain <= 0) return baseGain;
  return Math.max(1, Math.floor(baseGain / costMultiplier));
}

export function eraBenchmark(era: EraId): EraBenchmark {
  return ERAS[era - 1]!;
}

export function partDef(id: PartId): PartDef | undefined {
  return PART_BY_ID.get(id);
}

export function isPartId(n: number): n is PartId {
  return PART_BY_ID.has(n as PartId);
}

export function yearOf(quarterIndex: number): number {
  return START_YEAR + Math.floor(quarterIndex / 4);
}

export function quarterOfYear(quarterIndex: number): number {
  return (quarterIndex % 4) + 1;
}

export function formatQuarter(quarterIndex: number): string {
  return `Q${quarterOfYear(quarterIndex)} ${yearOf(quarterIndex)}`;
}

export function timelineDelta(state: MotorWorksState): number {
  return eraBenchmark(state.era).benchmarkQuarterIndex - state.quarterIndex;
}

export function deletionCount(state: MotorWorksState): number {
  return state.deletedParts.length;
}

export function optionalDeletionCount(state: MotorWorksState): number {
  return state.deletedParts.filter((id) => partDef(id)?.optional).length;
}

export function remainingSpareCount(state: MotorWorksState): number {
  return OPTIONAL_PART_IDS.filter((id) => !state.deletedParts.includes(id)).length;
}

export function partsOnMotor(state: MotorWorksState): number {
  return PARTS.length - state.deletedParts.length;
}

export function leanStreakOf(state: MotorWorksState): number {
  return optionalDeletionCount(state);
}

export function progressBonus(state: MotorWorksState): number {
  return deletionCount(state) * DELETION_PROGRESS_BONUS;
}

export function leanBuildBonus(state: MotorWorksState): number {
  return leanStreakOf(state) * LEAN_STREAK_BUILD_BONUS;
}

export function automateNeedsSparesGone(state: MotorWorksState): boolean {
  return deletionCount(state) < 1;
}

export function isQualificationFire(state: MotorWorksState): boolean {
  return gatesMet(state);
}

export function gatesMet(state: MotorWorksState): boolean {
  const gate = eraBenchmark(state.era);
  return (
    state.progress >= 100 &&
    state.thrust >= gate.thrustMin &&
    state.flow >= gate.flowMin &&
    state.reliability >= gate.reliabilityMin
  );
}

export function fiveStepGrade(state: MotorWorksState): FiveStepGrade {
  const t = state.fiveStep;
  let steps = 0;
  if (t.question > 0) steps++;
  if (t.deleted > 0) steps++;
  if (t.simplify > 0) steps++;
  if (t.accelerate > 0) steps++;
  if (t.automate > 0) steps++;
  let grade: FiveStepGrade =
    steps >= 5 ? "A" : steps === 4 ? "B" : steps === 3 ? "C" : steps === 2 ? "D" : "F";
  if (t.lockedInWaste > 0) {
    grade = grade === "A" ? "B" : grade === "B" ? "C" : grade === "C" ? "D" : "F";
  }
  return grade;
}

export function victoryDelta(state: MotorWorksState): number | null {
  const q = state.qualificationQuarters[5];
  if (q == null) return null;
  return ERA5_BENCHMARK_QUARTER - q;
}

export function createInitialState(
  speed: GameSpeed = DEFAULT_SIM_SPEED,
): MotorWorksState {
  const params = SPEEDS[speed] ?? SPEEDS.standard;
  return {
    speed: params.id,
    quarterIndex: 0,
    ap: params.apPerQuarter,
    budget: params.startBudget,
    thrust: START_THRUST,
    flow: START_FLOW,
    reliability: START_RELIABILITY,
    progress: 0,
    era: 1,
    motorsBuilt: 0,
    rud: false,
    deletedParts: [],
    qualificationQuarters: {},
    phase: "playing",
    fiveStep: {
      question: 0,
      deleted: 0,
      simplify: 0,
      accelerate: 0,
      automate: 0,
      lockedInWaste: 0,
    },
    firedMainEvents: [],
    firedMarathonEvents: [],
    pendingEvent: null,
    leanStreak: 0,
    stepChain: 0,
    lineJam: false,
    lastFireOutcome: null,
    partsDeletedTotal: 0,
    fewestParts: PARTS.length,
    overdriveFlash: false,
  };
}

function eventPaused(state: MotorWorksState): boolean {
  return state.pendingEvent != null;
}

function canSpendAp(state: MotorWorksState, cost: number): boolean {
  return state.phase === "playing" && !eventPaused(state) && state.ap >= cost;
}

function applyProgressGain(state: MotorWorksState, baseGain: number): number {
  if (baseGain <= 0) return clampGauge(state.progress + baseGain);
  const scaled = effectiveProgressGain(
    baseGain,
    speedParamsOf(state).eraBuildCost,
  );
  return clampGauge(
    state.progress + scaled + progressBonus(state) + leanBuildBonus(state),
  );
}

function resetChain(state: MotorWorksState): void {
  state.stepChain = 0;
}

function noteChain(state: MotorWorksState, expected: ChainStep, next: ChainStep): void {
  state.stepChain = state.stepChain === expected ? next : next === 1 ? 1 : 0;
}

function refreshLean(state: MotorWorksState): void {
  state.leanStreak = leanStreakOf(state);
}

function noteParts(state: MotorWorksState): void {
  const remaining = partsOnMotor(state);
  if (remaining < state.fewestParts) state.fewestParts = remaining;
}

function triggerOverdrive(state: MotorWorksState): void {
  state.thrust = clampGauge(state.thrust + OVERDRIVE_THRUST_BONUS);
  state.progress = applyProgressGain(state, OVERDRIVE_BUILD_BONUS);
  state.overdriveFlash = true;
  state.stepChain = 0;
}

function firedList(
  state: MotorWorksState,
  kind: EventKind,
): EraId[] {
  return kind === "main" ? state.firedMainEvents : state.firedMarathonEvents;
}

function alreadyFired(
  state: MotorWorksState,
  kind: EventKind,
  era: EraId,
): boolean {
  return firedList(state, kind).includes(era);
}

function maybeQueueEvent(state: MotorWorksState, kind: EventKind, era: EraId): boolean {
  if (alreadyFired(state, kind, era)) return false;
  if (!decisionEvent(kind, era)) return false;
  state.pendingEvent = { kind, era };
  firedList(state, kind).push(era);
  return true;
}

/** Queue the next due event at the start of a quarter. Mutates `state`. */
export function queueQuarterEventsInPlace(state: MotorWorksState): void {
  if (state.phase !== "playing" || state.pendingEvent) return;
  const params = speedParamsOf(state);
  if (
    params.marathonExtras &&
    state.progress >= MARATHON_EVENT_PROGRESS &&
    maybeQueueEvent(state, "marathon", state.era)
  ) {
    return;
  }
  if (state.progress >= MAIN_EVENT_PROGRESS) {
    maybeQueueEvent(state, "main", state.era);
  }
}

export function queueQuarterEvents(state: MotorWorksState): MotorWorksState {
  if (state.phase !== "playing" || state.pendingEvent) return state;
  const next = cloneState(state);
  queueQuarterEventsInPlace(next);
  if (
    next.pendingEvent == null &&
    next.firedMainEvents.length === state.firedMainEvents.length &&
    next.firedMarathonEvents.length === state.firedMarathonEvents.length
  ) {
    return state;
  }
  return next;
}

function spendCard(
  state: MotorWorksState,
  budgetCost: number,
): MotorWorksState | null {
  if (!canSpendAp(state, 1)) return null;
  if (state.budget < budgetCost) return null;
  const next = cloneState(state);
  next.ap -= 1;
  next.budget -= budgetCost;
  return next;
}

export function playResources(state: MotorWorksState): MotorWorksState {
  const next = spendCard(state, 10);
  if (!next) return state;
  next.thrust = clampGauge(next.thrust + 8);
  next.progress = applyProgressGain(next, 10);
  next.overdriveFlash = false;
  resetChain(next);
  return next;
}

export function playFactory(state: MotorWorksState): MotorWorksState {
  const next = spendCard(state, 8);
  if (!next) return state;
  next.flow = clampGauge(next.flow + 8);
  next.progress = applyProgressGain(next, 12);
  next.lineJam = false;
  next.overdriveFlash = false;
  resetChain(next);
  return next;
}

export function playQuestion(state: MotorWorksState): MotorWorksState {
  const next = spendCard(state, 0);
  if (!next) return state;
  next.reliability = clampGauge(next.reliability + 4);
  next.progress = applyProgressGain(next, 4);
  next.fiveStep.question += 1;
  next.overdriveFlash = false;
  noteChain(next, 0, 1);
  return next;
}

export function playSimplify(state: MotorWorksState): MotorWorksState {
  const next = spendCard(state, 0);
  if (!next) return state;
  next.flow = clampGauge(next.flow + 4);
  next.progress = applyProgressGain(next, 8);
  next.fiveStep.simplify += 1;
  next.overdriveFlash = false;
  noteChain(next, 2, 3);
  return next;
}

export function playAccelerate(state: MotorWorksState): MotorWorksState {
  const next = spendCard(state, 6);
  if (!next) return state;
  next.flow = clampGauge(next.flow + 6);
  next.progress = applyProgressGain(next, 10);
  next.fiveStep.accelerate += 1;
  next.overdriveFlash = false;
  noteChain(next, 3, 4);
  return next;
}

export function playAutomate(state: MotorWorksState): MotorWorksState {
  const next = spendCard(state, 12);
  if (!next) return state;
  next.overdriveFlash = false;
  if (deletionCount(next) >= 1) {
    next.flow = clampGauge(next.flow + 12);
    next.progress = applyProgressGain(next, 15);
    next.fiveStep.automate += 1;
    next.lineJam = false;
    if (next.stepChain === 4) triggerOverdrive(next);
    else resetChain(next);
  } else {
    next.flow = Math.max(LINE_JAM_FLOW_FLOOR, next.flow - AUTOMATE_JAM_FLOW_HIT);
    next.progress = applyProgressGain(next, 0);
    next.fiveStep.lockedInWaste += 1;
    next.lineJam = true;
    resetChain(next);
  }
  return next;
}

export function playCard(
  state: MotorWorksState,
  card: ActionCardId,
): MotorWorksState {
  switch (card) {
    case "resources":
      return playResources(state);
    case "factory":
      return playFactory(state);
    case "question":
      return playQuestion(state);
    case "simplify":
      return playSimplify(state);
    case "accelerate":
      return playAccelerate(state);
    case "automate":
      return playAutomate(state);
  }
}

export function resolveEvent(
  state: MotorWorksState,
  optionId: EventOptionId,
): MotorWorksState {
  if (state.phase !== "playing" || !state.pendingEvent) return state;
  const pending = state.pendingEvent;
  const event = decisionEvent(pending.kind, pending.era);
  if (!event) return state;
  if (!canChooseEventOption(state.budget, event, optionId)) return state;

  const option = eventOption(event, optionId);
  const waived = eventCostsWaived(state.budget, event);
  const next = cloneState(state);
  const effect = option.effect;

  if (effect.thrust) next.thrust = clampGauge(next.thrust + effect.thrust);
  if (effect.flow) next.flow = clampGauge(next.flow + effect.flow);
  if (effect.reliability) {
    next.reliability = clampGauge(next.reliability + effect.reliability);
  }
  if (effect.progress != null) {
    next.progress = applyProgressGain(next, effect.progress);
  }
  if (effect.budget && !waived) {
    next.budget = Math.max(0, next.budget + effect.budget);
  }
  if (effect.lockedInWaste) {
    next.fiveStep.lockedInWaste += effect.lockedInWaste;
  }

  next.pendingEvent = null;
  queueQuarterEventsInPlace(next);
  return next;
}

export function deletePart(
  state: MotorWorksState,
  partId: PartId,
): MotorWorksState {
  if (!canSpendAp(state, 1)) return state;
  const part = partDef(partId);
  if (!part) return state;
  if (state.deletedParts.includes(partId)) return state;
  if (state.deletedParts.length >= MAX_DELETIONS_PER_ERA) return state;

  const next = cloneState(state);
  next.ap -= 1;
  next.deletedParts.push(partId);

  if (part.optional) {
    next.flow = clampGauge(next.flow + 6);
    next.reliability = clampGauge(next.reliability - 8);
    next.fiveStep.deleted += 1;
    next.partsDeletedTotal += 1;
    next.lineJam = false;
    refreshLean(next);
    noteParts(next);
    noteChain(next, 1, 2);
  } else {
    next.reliability = 0;
    next.rud = true;
    resetChain(next);
  }
  next.overdriveFlash = false;
  return next;
}

function advanceQuarter(state: MotorWorksState): void {
  const params = speedParamsOf(state);
  state.quarterIndex += 1;
  state.ap = params.apPerQuarter;
  state.budget += params.incomePerQuarter;
}

export interface HotFireOptions {
  pushHarder?: boolean;
}

export function fireReliability(
  state: MotorWorksState,
  pushHarder = false,
): number {
  const raw = pushHarder
    ? state.reliability - PUSH_HARDER_RELIABILITY_COST
    : state.reliability;
  return clampGauge(raw);
}

export function classifyFire(
  state: MotorWorksState,
  pushHarder = false,
): FireOutcome {
  const params = speedParamsOf(state);
  const reliability = fireReliability(state, pushHarder);
  if (reliability < params.safeReliability) return "blowup";
  if (gatesMet(state)) return "qualify";
  if (
    reliability < params.safeReliability + CLOSE_CALL_RELIABILITY_BAND ||
    remainingSpareCount(state) >= 2
  ) {
    return "close";
  }
  return "clean";
}

export function hotFire(
  state: MotorWorksState,
  options: HotFireOptions = {},
): MotorWorksState {
  if (state.phase !== "playing") return state;
  if (state.rud) return state;
  if (eventPaused(state)) return state;

  const next = cloneState(state);
  const params = speedParamsOf(next);
  const pushHarder = !!options.pushHarder;
  next.overdriveFlash = false;

  if (pushHarder) {
    next.reliability = fireReliability(next, true);
  }

  if (next.reliability < params.safeReliability) {
    next.reliability = clampGauge(next.reliability - 10);
    next.progress = clampGauge(next.progress - 15);
    next.rud = true;
    next.lastFireOutcome = "blowup";
    resetChain(next);
    advanceQuarter(next);
    queueQuarterEventsInPlace(next);
    return next;
  }

  if (pushHarder) {
    next.progress = applyProgressGain(next, PUSH_HARDER_BUILD_SURGE);
  }

  const outcome = classifyFire(next, false);
  next.lastFireOutcome = outcome === "qualify" ? "qualify" : outcome;

  if (gatesMet(next)) {
    next.lastFireOutcome = "qualify";
    noteParts(next);
    next.qualificationQuarters[next.era] = next.quarterIndex;
    next.motorsBuilt += 1;
    if (next.era === 5) {
      next.phase = "victory";
      return next;
    }
    next.era = (next.era + 1) as EraId;
    next.progress = 0;
    next.deletedParts = [];
    next.leanStreak = 0;
    next.lineJam = false;
    resetChain(next);
  }

  advanceQuarter(next);
  queueQuarterEventsInPlace(next);
  return next;
}

export function restorePart(state: MotorWorksState): MotorWorksState {
  if (state.phase !== "playing") return state;
  if (!state.rud) return state;
  if (eventPaused(state)) return state;

  const next = cloneState(state);
  if (next.deletedParts.length > 0) {
    const restored = next.deletedParts.pop();
    if (restored != null && partDef(restored)?.optional) {
      next.partsDeletedTotal = Math.max(0, next.partsDeletedTotal - 1);
    }
  }
  next.reliability = clampGauge(next.reliability + 15);
  next.rud = false;
  next.lineJam = false;
  refreshLean(next);
  resetChain(next);
  next.overdriveFlash = false;
  return next;
}

export function canResolveEvent(
  state: MotorWorksState,
  optionId: EventOptionId,
): boolean {
  if (state.phase !== "playing" || !state.pendingEvent) return false;
  const event = decisionEvent(state.pendingEvent.kind, state.pendingEvent.era);
  if (!event) return false;
  return canChooseEventOption(state.budget, event, optionId);
}

export function canPlayCard(state: MotorWorksState, card: ActionCardId): boolean {
  if (!canSpendAp(state, 1)) return false;
  switch (card) {
    case "resources":
      return state.budget >= 10;
    case "factory":
      return state.budget >= 8;
    case "question":
    case "simplify":
      return true;
    case "accelerate":
      return state.budget >= 6;
    case "automate":
      return state.budget >= 12;
  }
}

export function canDeletePart(state: MotorWorksState, partId: PartId): boolean {
  if (!canSpendAp(state, 1)) return false;
  if (!partDef(partId)) return false;
  if (state.deletedParts.includes(partId)) return false;
  if (state.deletedParts.length >= MAX_DELETIONS_PER_ERA) return false;
  return true;
}

export function canHotFire(state: MotorWorksState): boolean {
  return state.phase === "playing" && !state.rud && !eventPaused(state);
}

export function canRestorePart(state: MotorWorksState): boolean {
  return state.phase === "playing" && state.rud && !eventPaused(state);
}

export type { EventKind, EventOptionId, PendingEvent };
export {
  MAIN_EVENTS,
  MARATHON_EVENTS,
  decisionEvent,
} from "./events";
