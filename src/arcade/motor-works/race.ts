/**
 * Motor Works timeline race and era card copy (#401).
 * Pure selectors. No DOM, no timers. Simulation numbers stay in sim.ts.
 */
import {
  ERAS,
  eraBenchmark,
  type ActionCardId,
  type EraId,
  type MotorWorksState,
} from "./sim";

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

export interface EraCardCopy {
  family: string;
  title: string;
  blurb: string;
}

const CARD_FAMILY: Record<ActionCardId, string> = {
  resources: "Resources & Crew",
  factory: "Factory Floor",
  question: "5-Step Flow",
  simplify: "5-Step Flow",
  accelerate: "5-Step Flow",
  automate: "5-Step Flow",
};

const CARD_TITLES: Record<ActionCardId, Record<EraId, string>> = {
  resources: {
    1: "Hire crew",
    2: "Add welders",
    3: "Add Raptor crew",
    4: "Add line crew",
    5: "Add finish crew",
  },
  factory: {
    1: "Clear bottleneck",
    2: "Clear weld queue",
    3: "Clear pipe queue",
    4: "Clear print queue",
    5: "Clear final queue",
  },
  question: {
    1: "Ask if needed",
    2: "Ask if a bolt is needed",
    3: "Ask if a pipe is needed",
    4: "Ask if a shield is needed",
    5: "Ask if a cover is needed",
  },
  simplify: {
    1: "Simplify",
    2: "Simplify welds",
    3: "Simplify pipes",
    4: "Simplify the line",
    5: "Simplify the body",
  },
  accelerate: {
    1: "Speed up",
    2: "Speed up welding",
    3: "Speed up piping",
    4: "Speed up printing",
    5: "Speed up finishing",
  },
  automate: {
    1: "Automate",
    2: "Automate welding",
    3: "Automate pipes",
    4: "Automate printing",
    5: "Automate finishing",
  },
};

/** Era 1 blurbs match #400. Later eras keep the same real effect. */
const CARD_BLURBS: Record<ActionCardId, Record<EraId, string>> = {
  resources: {
    1: "Spend 10 Budget. Thrust goes up.",
    2: "Spend 10 Budget on welders. Thrust goes up.",
    3: "Spend 10 Budget on Raptor crew. Thrust goes up.",
    4: "Spend 10 Budget on line crew. Thrust goes up.",
    5: "Spend 10 Budget on finish crew. Thrust goes up.",
  },
  factory: {
    1: "Spend 8 Budget. Flow goes up.",
    2: "Spend 8 Budget to clear the weld queue. Flow goes up.",
    3: "Spend 8 Budget to clear the pipe queue. Flow goes up.",
    4: "Spend 8 Budget to clear the print queue. Flow goes up.",
    5: "Spend 8 Budget to clear the final queue. Flow goes up.",
  },
  question: {
    1: "Ask if a part is truly needed. Reliability +4.",
    2: "Ask if a bolt is truly needed. Reliability +4.",
    3: "Ask if a pipe is truly needed. Reliability +4.",
    4: "Ask if a shield is truly needed. Reliability +4.",
    5: "Ask if a cover is truly needed. Reliability +4.",
  },
  simplify: {
    1: "Make the path simpler. Flow goes up.",
    2: "Make the welds simpler. Flow goes up.",
    3: "Make the pipes simpler. Flow goes up.",
    4: "Make the line simpler. Flow goes up.",
    5: "Make the body simpler. Flow goes up.",
  },
  accelerate: {
    1: "Spend 6 Budget. The factory works faster.",
    2: "Spend 6 Budget. Welding works faster.",
    3: "Spend 6 Budget. Piping works faster.",
    4: "Spend 6 Budget. Printing works faster.",
    5: "Spend 6 Budget. Finishing works faster.",
  },
  automate: {
    1: "Spend 12 Budget. Remove a spare part first.",
    2: "Spend 12 Budget. Remove a spare weld part first.",
    3: "Spend 12 Budget. Remove a spare pipe first.",
    4: "Spend 12 Budget. Remove a spare printed part first.",
    5: "Spend 12 Budget. Remove a spare finish part first.",
  },
};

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

export function eraCardCopy(era: EraId, cardId: ActionCardId): EraCardCopy {
  return {
    family: CARD_FAMILY[cardId],
    title: CARD_TITLES[cardId][era],
    blurb: CARD_BLURBS[cardId][era],
  };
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
