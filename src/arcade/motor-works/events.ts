/**
 * Motor Works decision events (#393).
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
    body: "McGregor is the Texas field where SpaceX fires engines on a test stand — a strong metal frame that holds the motor still. More stands mean the factory can test faster.",
    optionA: {
      id: "a",
      title: "Build stands",
      blurb: "Spend 15 Budget. Flow +8. Flow is how fast the factory can work.",
      effect: { flow: 8, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Rent time",
      blurb: "Build progress +8. Reliability −4. Rented stands are a bit less careful.",
      effect: { progress: 8, reliability: -4 },
    },
  },
  {
    kind: "main",
    era: 2,
    title: "1,000th Merlin Cadence",
    body: "Cadence means the factory builds engines in a steady rhythm, like a drumbeat. Merlin is the earlier SpaceX motor. The 1,000th Merlin is a factory milestone.",
    optionA: {
      id: "a",
      title: "Standardize the line",
      blurb: "Flow +8 and Thrust +2. The same steps, repeated, keep work moving.",
      effect: { flow: 8, thrust: 2 },
    },
    optionB: {
      id: "b",
      title: "Custom builds",
      blurb: "Thrust +8. Flow −4. Special motors push harder, but the line slows down.",
      effect: { thrust: 8, flow: -4 },
    },
  },
  {
    kind: "main",
    era: 3,
    title: "SX500 Superalloy Unlock",
    body: "A superalloy is a metal mix that stays strong when the chamber is extremely hot. SX500 is the new alloy for Raptor, the methane motor.",
    optionA: {
      id: "a",
      title: "Adopt SX500",
      blurb: "Spend 20 Budget. Reliability +8. The hotter metal is less likely to crack.",
      effect: { reliability: 8, budget: -20 },
    },
    optionB: {
      id: "b",
      title: "Keep current alloy",
      blurb: "Build progress +6. Reliability −3. The old metal is cheaper, but less tough.",
      effect: { progress: 6, reliability: -3 },
    },
  },
  {
    kind: "main",
    era: 4,
    title: "Starfactory 3D-Printed Subassemblies",
    body: "A subassembly is a chunk of the motor built as one piece. Starfactory can 3D-print those chunks instead of bolting many small machined parts together.",
    optionA: {
      id: "a",
      title: "Print subassemblies",
      blurb: "Spend 15 Budget. Flow +10. Printing one piece clears a slow spot.",
      effect: { flow: 10, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Keep machined parts",
      blurb: "Reliability +4. Flow −2. Careful machining is steady, but slower.",
      effect: { reliability: 4, flow: -2 },
    },
  },
  {
    kind: "main",
    era: 5,
    title: "Premature-Automation Trap",
    body: "Premature means too early. Automate — adding robots — before you delete extra parts, and the leftover waste locks in.",
    optionA: {
      id: "a",
      title: "Delete parts first",
      blurb: "Flow +6 and Reliability +4. Clear spare parts, then speed the line.",
      effect: { flow: 6, reliability: 4 },
    },
    optionB: {
      id: "b",
      title: "Automate now",
      blurb: "Flow −8. Build progress +0. Locked-In Waste: robots stacked on parts you still do not need.",
      effect: { flow: -8, progress: 0, lockedInWaste: 1 },
    },
  },
];

export const MARATHON_EVENTS: DecisionEvent[] = [
  {
    kind: "marathon",
    era: 1,
    title: "Supply chain: forgings",
    body: "A forging is a metal part squeezed into shape while it is hot. The supply chain is the line of suppliers who ship those parts to the factory.",
    optionA: {
      id: "a",
      title: "Order early",
      blurb: "Spend 10 Budget. Build progress +5. Early forgings keep the build moving.",
      effect: { progress: 5, budget: -10 },
    },
    optionB: {
      id: "b",
      title: "Wait for supplier",
      blurb: "Reliability +3. Flow −3. Waiting is careful, but the factory slows.",
      effect: { reliability: 3, flow: -3 },
    },
  },
  {
    kind: "marathon",
    era: 2,
    title: "Metallurgy: chamber liner",
    body: "Metallurgy is the science of metals. The chamber liner is the inner wall that faces the fire. Copper carries heat away; steel is tougher but holds heat.",
    optionA: {
      id: "a",
      title: "Copper liner",
      blurb: "Spend 12 Budget. Thrust +5. Copper lets the chamber run hotter.",
      effect: { thrust: 5, budget: -12 },
    },
    optionB: {
      id: "b",
      title: "Steel liner",
      blurb: "Reliability +4. Thrust −2. Steel lasts, but the motor pushes a bit less.",
      effect: { reliability: 4, thrust: -2 },
    },
  },
  {
    kind: "marathon",
    era: 3,
    title: "Supply chain: methane purity",
    body: "Raptor burns methane, a clean rocket fuel. Purity means the fuel has almost no leftover junk mixed in. Dirty fuel can make the motor stumble.",
    optionA: {
      id: "a",
      title: "Add purifier",
      blurb: "Spend 12 Budget. Reliability +5. Cleaner methane fires more evenly.",
      effect: { reliability: 5, budget: -12 },
    },
    optionB: {
      id: "b",
      title: "Use delivered fuel",
      blurb: "Flow +4. Reliability −4. The delivered fuel is faster to use, but less steady.",
      effect: { flow: 4, reliability: -4 },
    },
  },
  {
    kind: "marathon",
    era: 4,
    title: "Metallurgy: nozzle cooling channels",
    body: "The nozzle is the bell that aims the blast. Cooling channels are tiny tunnels that carry cold fuel so the metal does not melt.",
    optionA: {
      id: "a",
      title: "Mill channels",
      blurb: "Spend 15 Budget. Reliability +6. Milling cuts clean tunnels in the metal.",
      effect: { reliability: 6, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Printed channels",
      blurb: "Flow +6. Reliability −3. Printing is faster, but the tunnels can be less even.",
      effect: { flow: 6, reliability: -3 },
    },
  },
  {
    kind: "marathon",
    era: 5,
    title: "Supply chain: integrated manifolds",
    body: "A manifold is a block that splits fuel into many paths. Integrated means those paths are built into one piece instead of many vendor pipes.",
    optionA: {
      id: "a",
      title: "Bring in-house",
      blurb: "Spend 15 Budget. Flow +6. Making manifolds here cuts a shipping wait.",
      effect: { flow: 6, budget: -15 },
    },
    optionB: {
      id: "b",
      title: "Keep vendors",
      blurb: "Thrust +4. Flow −3. Outside shops can push harder, but parts arrive slower.",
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
