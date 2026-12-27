/**
 * Motor Works player-facing feedback (#400).
 * Pure selectors and copy helpers. No DOM, no timers.
 * Simulation numbers stay in sim.ts; this file only reads them.
 */
import {
  eraBenchmark,
  type MotorWorksState,
} from "./sim";

export interface GaugeDeltas {
  thrust: number;
  flow: number;
  reliability: number;
  build: number;
  budget: number;
}

export interface EngineGate {
  current: number;
  need: number;
  met: boolean;
}

export interface NextEngineGoal {
  motor: string;
  progress: number;
  thrust: EngineGate;
  flow: EngineGate;
  reliability: EngineGate;
}

export const GAUGE_POP_MS = 1200;

/** Signed change on each gauge after a successful action. */
export function gaugeDeltas(
  before: MotorWorksState,
  after: MotorWorksState,
): GaugeDeltas {
  return {
    thrust: after.thrust - before.thrust,
    flow: after.flow - before.flow,
    reliability: after.reliability - before.reliability,
    build: after.progress - before.progress,
    budget: after.budget - before.budget,
  };
}

export function hasGaugeDelta(deltas: GaugeDeltas): boolean {
  return (
    deltas.thrust !== 0 ||
    deltas.flow !== 0 ||
    deltas.reliability !== 0 ||
    deltas.build !== 0 ||
    deltas.budget !== 0
  );
}

function gate(current: number, need: number): EngineGate {
  return { current, need, met: current >= need };
}

/** Current era motor plus the locked #391 Thrust / Flow / Reliability gates. */
export function nextEngineGoal(state: MotorWorksState): NextEngineGoal {
  const era = eraBenchmark(state.era);
  return {
    motor: era.motor,
    progress: state.progress,
    thrust: gate(state.thrust, era.thrustMin),
    flow: gate(state.flow, era.flowMin),
    reliability: gate(state.reliability, era.reliabilityMin),
  };
}

export function movesLeftLabel(n: number): string {
  if (n === 1) return "1 Move left";
  return `${n} Moves left`;
}

/** Prominent counter above the action cards. */
export function movesLeftPillLabel(n: number): string {
  if (n === 1) return "1 Move Left";
  return `${n} Moves Left`;
}

/** Fill 0–100 for a gauge bar aimed at the next-engine gate. */
export function gaugeFillPercent(current: number, need: number): number {
  if (need <= 0) return 100;
  const pct = Math.round((current / need) * 100);
  if (pct < 0) return 0;
  if (pct > 100) return 100;
  return pct;
}

export function gaugeNeedLabel(label: string, gateValue: EngineGate): string {
  if (gateValue.met) return `${label} Ready`;
  return `${label} ${gateValue.current} / ${gateValue.need}`;
}

export function movesReadyLabel(n: number): string {
  if (n === 1) return "1 Move ready";
  return `${n} Moves ready`;
}

export function signedDeltaLabel(delta: number, label: string): string {
  const sign = delta > 0 ? "+" : "−";
  return `${sign}${Math.abs(delta)} ${label}`;
}

export function engineGateLabel(label: string, gateValue: EngineGate): string {
  if (gateValue.met) return `${label} Ready`;
  return `${label} ${gateValue.current} / ${gateValue.need}`;
}
