/**
 * Motor Works decision events (#393 / #415).
 * Pure catalog + affordability. No DOM.
 */
import type { EraId } from "./sim";

export type EventKind = "main" | "marathon";
export type EventOptionId = "a" | "b";

export interface EventEffect {
  thrust?: number;
  flow?: number;
  reliability?: number;
  /** Base era-build progress before the speed cost multiplier. */
  progress?: number;
  /** Negative numbers spend Budget. */
  budget?: number;
  lockedInWaste?: number;
}

export interface EventOption {
  id: EventOptionId;
  title: string;
  blurb: string;
  effect: EventEffect;
}

export interface DecisionEvent {
  kind: EventKind;
  era: EraId;
  title: string;
  body: string;
  optionA: EventOption;
  optionB: EventOption;
}

export interface PendingEvent {
  kind: EventKind;
  era: EraId;
}

export const MAIN_EVENT_PROGRESS = 50;
export const MARATHON_EVENT_PROGRESS = 25;

export const MAIN_EVENTS: DecisionEvent[] = [
  {
    kind: "main",
    era: 1,
    title: "McGregor Test-Stand Ramp",
    body: "McGregor is the Texas field where SpaceX fires engines. More test stands mean the factory can roar through Hot-Fire faster.",
    optionA: {
      id: "a",
      title: "Raise new stands",
      blurb: "Spend 15 Budget. Extra stands let the factory test faster.",
      effect: { flow: 8, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Rent stand time",
      blurb: "Build jumps ahead. Rented stands are a little less careful.",
      effect: { progress: 8, reliability: -4 },
    },
  },
  {
    kind: "main",
    era: 2,
    title: "1,000th Merlin Cadence",
    body: "The 1,000th Merlin is rolling off the line. Cadence is the factory drumbeat — keep the same beat, or build special motors that push harder.",
    optionA: {
      id: "a",
      title: "Lock the drumbeat",
      blurb: "Same steps, repeated. Flow and Thrust both climb.",
      effect: { flow: 8, thrust: 2 },
    },
    optionB: {
      id: "b",
      title: "Build special motors",
      blurb: "Thrust jumps. Special motors push harder, but the line slows.",
      effect: { thrust: 8, flow: -4 },
    },
  },
  {
    kind: "main",
    era: 3,
    title: "SX500 Superalloy Unlock",
    body: "SX500 is a new metal mix for Raptor. It stays strong when the chamber is extremely hot, so the motor is less likely to crack.",
    optionA: {
      id: "a",
      title: "Pour SX500",
      blurb: "Spend 20 Budget. The hotter metal holds. Reliability climbs.",
      effect: { reliability: 8, budget: -20 },
    },
    optionB: {
      id: "b",
      title: "Keep the old alloy",
      blurb: "Build moves ahead. The old metal is cheaper, but less tough.",
      effect: { progress: 6, reliability: -3 },
    },
  },
  {
    kind: "main",
    era: 4,
    title: "Starfactory 3D-Printed Subassemblies",
    body: "Starfactory can 3D-print a whole chunk of the motor as one piece, instead of bolting many small machined parts together.",
    optionA: {
      id: "a",
      title: "Print the chunks",
      blurb: "Spend 15 Budget. One printed piece unjams a slow spot.",
      effect: { flow: 10, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Keep machining",
      blurb: "Careful machining stays steady. Reliability up, Flow a bit slower.",
      effect: { reliability: 4, flow: -2 },
    },
  },
  {
    kind: "main",
    era: 5,
    title: "Premature-Automation Trap",
    body: "Robots love a clean line. Snap them on while spare parts are still bolted to the motor, and leftover waste locks in.",
    optionA: {
      id: "a",
      title: "Yank spares first",
      blurb: "Clear spare parts, then speed the line. Flow and Reliability climb.",
      effect: { flow: 6, reliability: 4 },
    },
    optionB: {
      id: "b",
      title: "Robots on now",
      blurb: "Flow drops. Locked-In Waste: robots stacked on parts you still do not need.",
      effect: { flow: -8, progress: 0, lockedInWaste: 1 },
    },
  },
];

export const MARATHON_EVENTS: DecisionEvent[] = [
  {
    kind: "marathon",
    era: 1,
    title: "Hot Forgings Incoming",
    body: "A forging is a metal part squeezed into shape while it is hot. Order early and the build keeps moving. Wait, and the factory sits.",
    optionA: {
      id: "a",
      title: "Order the forgings now",
      blurb: "Spend 10 Budget. Early metal keeps the build moving.",
      effect: { progress: 5, budget: -10 },
    },
    optionB: {
      id: "b",
      title: "Wait for the truck",
      blurb: "Waiting is careful. Reliability up, but the factory slows.",
      effect: { reliability: 3, flow: -3 },
    },
  },
  {
    kind: "marathon",
    era: 2,
    title: "Chamber Liner Call",
    body: "The chamber liner is the inner wall that faces the fire. Copper carries heat away. Steel is tougher, but it holds heat.",
    optionA: {
      id: "a",
      title: "Fit a copper liner",
      blurb: "Spend 12 Budget. Copper lets the chamber run hotter. Thrust climbs.",
      effect: { thrust: 5, budget: -12 },
    },
    optionB: {
      id: "b",
      title: "Fit a steel liner",
      blurb: "Steel lasts. Reliability up, but the motor pushes a bit less.",
      effect: { reliability: 4, thrust: -2 },
    },
  },
  {
    kind: "marathon",
    era: 3,
    title: "Methane Purity Call",
    body: "Raptor burns methane, a clean rocket fuel. Dirty fuel can make the motor stumble. Clean fuel fires more evenly.",
    optionA: {
      id: "a",
      title: "Run the purifier",
      blurb: "Spend 12 Budget. Cleaner methane. Reliability climbs.",
      effect: { reliability: 5, budget: -12 },
    },
    optionB: {
      id: "b",
      title: "Burn fuel as delivered",
      blurb: "Faster to start. Flow up, but the fire is less steady.",
      effect: { flow: 4, reliability: -4 },
    },
  },
  {
    kind: "marathon",
    era: 4,
    title: "Nozzle Cooling Call",
    body: "The nozzle is the bell that aims the blast. Tiny cooling tunnels carry cold fuel so the metal does not melt.",
    optionA: {
      id: "a",
      title: "Mill the tunnels",
      blurb: "Spend 15 Budget. Clean-cut tunnels. Reliability climbs.",
      effect: { reliability: 6, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Print the tunnels",
      blurb: "Printing is faster. Flow up, but the tunnels can be less even.",
      effect: { flow: 6, reliability: -3 },
    },
  },
  {
    kind: "marathon",
    era: 5,
    title: "Manifold Make-or-Buy",
    body: "A manifold is a block that splits fuel into many paths. Make it here as one piece, or wait on outside shops.",
    optionA: {
      id: "a",
      title: "Make manifolds here",
      blurb: "Spend 15 Budget. No shipping wait. Flow climbs.",
      effect: { flow: 6, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Keep the outside shops",
      blurb: "Outside shops can push harder. Thrust up, but parts arrive slower.",
      effect: { thrust: 4, flow: -3 },
    },
  },
];

export function decisionEvent(
  kind: EventKind,
  era: EraId,
): DecisionEvent | undefined {
  const list = kind === "main" ? MAIN_EVENTS : MARATHON_EVENTS;
  return list.find((event) => event.era === era);
}

export function eventOption(
  event: DecisionEvent,
  id: EventOptionId,
): EventOption {
  return id === "a" ? event.optionA : event.optionB;
}

export function optionBudgetCost(option: EventOption): number {
  const delta = option.effect.budget ?? 0;
  return delta < 0 ? -delta : 0;
}

export function canAffordBudget(budget: number, cost: number): boolean {
  return cost <= 0 || budget >= cost;
}

/** True when neither option can be paid, so the Budget cost is waived. */
export function eventCostsWaived(
  budget: number,
  event: DecisionEvent,
): boolean {
  return (
    !canAffordBudget(budget, optionBudgetCost(event.optionA)) &&
    !canAffordBudget(budget, optionBudgetCost(event.optionB))
  );
}

export function canChooseEventOption(
  budget: number,
  event: DecisionEvent,
  id: EventOptionId,
): boolean {
  if (eventCostsWaived(budget, event)) return true;
  return canAffordBudget(budget, optionBudgetCost(eventOption(event, id)));
}
