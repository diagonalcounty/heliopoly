/**
 * Tap-to-explain copy (#397). Locked sentences for a 9-year-old.
 */

export type HelpId =
  | "thrust"
  | "flow"
  | "reliability"
  | "budget"
  | "moves"
  | "bottleneck"
  | "question"
  | "simplify"
  | "rud"
  | "eraGoal";

export interface HelpTopic {
  id: HelpId;
  name: string;
  sentence: string;
}

export const HELP_TOPICS: Record<HelpId, HelpTopic> = {
  thrust: {
    id: "thrust",
    name: "Thrust",
    sentence:
      "Thrust is how hard the motor pushes. A bigger number means a stronger push.",
  },
  flow: {
    id: "flow",
    name: "Flow",
    sentence: "Flow is how fast the factory can build. Clear a slow spot to raise it.",
  },
  reliability: {
    id: "reliability",
    name: "Reliability",
    sentence: "Reliability is how likely the motor is to fire without blowing up.",
  },
  budget: {
    id: "budget",
    name: "Budget",
    sentence: "Budget is the money you can spend on crew and factory upgrades.",
  },
  moves: {
    id: "moves",
    name: "Moves",
    sentence: "Moves are how many actions you can take before Hot-Fire.",
  },
  bottleneck: {
    id: "bottleneck",
    name: "Bottleneck",
    sentence:
      "A bottleneck is the slowest spot in the factory. Clearing it helps work move faster.",
  },
  question: {
    id: "question",
    name: "Do We Need This",
    sentence:
      "This asks if a part is truly needed. If it is not, the motor gets more reliable.",
  },
  simplify: {
    id: "simplify",
    name: "Cut the Extra Steps",
    sentence:
      "Cut the Extra Steps means drop work the motor does not need, so the factory moves faster.",
  },
  rud: {
    id: "rud",
    name: "RUD",
    sentence:
      "RUD means Rapid Unscheduled Disassembly — a Kaboom on the test stand. Put the part back and fire again.",
  },
  eraGoal: {
    id: "eraGoal",
    name: "the era goal",
    sentence:
      'This engine is ready when Build is 100% and Thrust, Flow, and Reliability each reach the number shown as "need".',
  },
};

/** Legend order for the single ? Help drawer. */
export const HELP_LEGEND: readonly HelpId[] = [
  "thrust",
  "flow",
  "reliability",
  "budget",
  "moves",
  "bottleneck",
  "question",
  "simplify",
  "rud",
  "eraGoal",
];

export function helpAriaLabel(id: HelpId): string {
  return `What is ${HELP_TOPICS[id].name}?`;
}

export function isHelpId(value: string): value is HelpId {
  return value in HELP_TOPICS;
}
