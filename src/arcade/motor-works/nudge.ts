/**
 * Unused-move and stuck-turn nudge selector (#397).
 * Pure. Never spends a move and never blocks Hot-Fire.
 */
import { eraBenchmark, type MotorWorksState } from "./sim";

export type LaggingGauge = "thrust" | "flow" | "reliability";

export interface CoachNudge {
  movesLeft: boolean;
  laggingGauge: LaggingGauge | null;
}

const GAUGE_ORDER: readonly LaggingGauge[] = ["thrust", "flow", "reliability"];

export function coachNudge(state: MotorWorksState): CoachNudge {
  const era = eraBenchmark(state.era);
  const current: Record<LaggingGauge, number> = {
    thrust: state.thrust,
    flow: state.flow,
    reliability: state.reliability,
  };
  const need: Record<LaggingGauge, number> = {
    thrust: era.thrustMin,
    flow: era.flowMin,
    reliability: era.reliabilityMin,
  };

  let laggingGauge: LaggingGauge | null = null;
  let worst = 0;
  for (const gauge of GAUGE_ORDER) {
    const deficit = need[gauge] - current[gauge];
    if (deficit > worst) {
      worst = deficit;
      laggingGauge = gauge;
    }
  }

  return {
    movesLeft: state.ap >= 1,
    laggingGauge,
  };
}
