/**
 * Motor Works timeline race (#401).
 * Pure selectors. No DOM, no timers. Simulation numbers stay in sim.ts.
 * Card titles live in cards.ts so Fun Pass A can rename them without
 * colliding with race-bar work.
 */
import {
  ERAS,
  eraBenchmark,
  type EraId,
  type MotorWorksState,
} from "./sim";
export { eraCardCopy, type EraCardCopy } from "./cards";

export const RACE_START_QUARTER = 0;
export const RACE_END_QUARTER = 97;

export const MOTOR_SHORT: Record<EraId, string> = {
  1: "M1A",
  2: "M1D",
  3: "R1",
  4: "R2",
  5: "R3",
};

export interface RacePin {
  era: EraId;
  motor: string;
  shortMotor: string;
  spacexDate: string;
  quarterIndex: number;
  percent: number;
}

export interface QualifiedMark {
  era: EraId;
  motor: string;
  quarterIndex: number;
  percent: number;
}

export interface TimelineRace {
  startQuarter: number;
  endQuarter: number;
  quarterIndex: number;
  youPercent: number;
  spacexPercent: number;
  youMotor: string;
  spacexByNow: string;
  pins: RacePin[];
  qualifiedMarks: QualifiedMark[];
}

export function clampQuarter(quarterIndex: number): number {
  if (quarterIndex < RACE_START_QUARTER) return RACE_START_QUARTER;
  if (quarterIndex > RACE_END_QUARTER) return RACE_END_QUARTER;
  return quarterIndex;
}

/** Locked position formula: clamp(quarter, 0, 97) / 97 * 100. */
export function racePercent(quarterIndex: number): number {
  return (clampQuarter(quarterIndex) / RACE_END_QUARTER) * 100;
}

export function spacexByNow(quarterIndex: number): string {
  let motor = "No engine yet";
  for (const era of ERAS) {
    if (era.benchmarkQuarterIndex <= quarterIndex) motor = era.motor;
  }
  return motor;
}

export function timelineRace(state: MotorWorksState): TimelineRace {
  const quarterIndex = state.quarterIndex;
  const youPercent = racePercent(quarterIndex);
  const pins: RacePin[] = ERAS.map((era) => ({
    era: era.era,
    motor: era.motor,
    shortMotor: MOTOR_SHORT[era.era],
    spacexDate: era.spacexDate,
    quarterIndex: era.benchmarkQuarterIndex,
    percent: racePercent(era.benchmarkQuarterIndex),
  }));
  const qualifiedMarks: QualifiedMark[] = [];
  for (const era of ERAS) {
    const q = state.qualificationQuarters[era.era];
    if (q == null) continue;
    qualifiedMarks.push({
      era: era.era,
      motor: era.motor,
      quarterIndex: q,
      percent: racePercent(q),
    });
  }
  return {
    startQuarter: RACE_START_QUARTER,
    endQuarter: RACE_END_QUARTER,
    quarterIndex,
    youPercent,
    spacexPercent: youPercent,
    youMotor: eraBenchmark(state.era).motor,
    spacexByNow: spacexByNow(quarterIndex),
    pins,
    qualifiedMarks,
  };
}
