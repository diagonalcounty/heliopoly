/**
 * Motor Works timeline race (#401 / #417).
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

export type RaceCallout =
  | "Neck and neck"
  | "Pulling ahead"
  | "SpaceX is catching up"
  | "New Record Pace!";

export interface TimelineRace {
  startQuarter: number;
  endQuarter: number;
  quarterIndex: number;
  youPercent: number;
  spacexPercent: number;
  ghostPercent: number | null;
  callout: RaceCallout;
  youMotor: string;
  spacexByNow: string;
  pins: RacePin[];
  qualifiedMarks: QualifiedMark[];
}

export interface RaceBestGhost {
  bestQuarterIndex: number;
  bestEraQuarterIndex: readonly (number | null)[];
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

/** SpaceX follows the real 2002–2026 calendar and historical motor dates. */
export function spacexRacePercent(quarterIndex: number): number {
  return racePercent(quarterIndex);
}

/**
 * You advance by engine and build progress, not by the calendar.
 * Five motors fill the bar: each era is 20%, and Build % fills that slice.
 */
export function youRacePercent(state: MotorWorksState): number {
  if (state.phase === "victory") return 100;
  const eraIndex = state.era - 1;
  const slice = Math.max(0, Math.min(100, state.progress)) / 100;
  const raw = ((eraIndex + slice) / 5) * 100;
  if (raw < 0) return 0;
  if (raw > 100) return 100;
  return raw;
}

export function personalBestGhostPercent(
  best: RaceBestGhost | null | undefined,
  quarterIndex: number,
): number | null {
  if (!best) return null;
  const marks = best.bestEraQuarterIndex;
  if (!marks || marks.length !== 5) return null;
  if (marks.every((q) => q == null)) return null;

  const q = clampQuarter(quarterIndex);
  let prevQuarter = 0;
  let prevPercent = 0;
  for (let i = 0; i < 5; i++) {
    const mark = marks[i];
    const nextPercent = ((i + 1) / 5) * 100;
    if (mark == null) {
      return prevPercent;
    }
    if (q <= mark) {
      const span = Math.max(1, mark - prevQuarter);
      const t = Math.max(0, Math.min(1, (q - prevQuarter) / span));
      return prevPercent + (nextPercent - prevPercent) * t;
    }
    prevQuarter = mark;
    prevPercent = nextPercent;
  }
  return 100;
}

export function raceCallout(
  youPercent: number,
  spacexPercent: number,
  ghostPercent: number | null,
): RaceCallout {
  if (ghostPercent != null && youPercent > ghostPercent + 1.5) {
    return "New Record Pace!";
  }
  const gap = youPercent - spacexPercent;
  if (gap > 6) return "Pulling ahead";
  if (gap < -6) return "SpaceX is catching up";
  return "Neck and neck";
}

export function timelineRace(
  state: MotorWorksState,
  best?: RaceBestGhost | null,
): TimelineRace {
  const quarterIndex = state.quarterIndex;
  const youPercent = youRacePercent(state);
  const spacexPercent = spacexRacePercent(quarterIndex);
  const ghostPercent = personalBestGhostPercent(best, quarterIndex);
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
      percent: (era.era / 5) * 100,
    });
  }
  return {
    startQuarter: RACE_START_QUARTER,
    endQuarter: RACE_END_QUARTER,
    quarterIndex,
    youPercent,
    spacexPercent,
    ghostPercent,
    callout: raceCallout(youPercent, spacexPercent, ghostPercent),
    youMotor: eraBenchmark(state.era).motor,
    spacexByNow: spacexByNow(quarterIndex),
    pins,
    qualifiedMarks,
  };
}
