/**
 * Honest disabled-state reasons (#397).
 * Run: npx tsx src/arcade/motor-works/disabled.test.ts
 */
import {
  CARD_BUDGET_COST,
  STATUS_ALREADY_REMOVED,
  STATUS_NO_MOVES,
  STATUS_RESTORE_FIRST,
  STATUS_SPARES_GONE,
  cardBlockReason,
  cardIsUsable,
  needBudgetStatus,
  partBlockReason,
  partIsUsable,
} from "./disabled";
import {
  createInitialState,
  deletePart,
  playCard,
  playResources,
  type ActionCardId,
  type MotorWorksState,
} from "./sim";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

function snapshot(state: MotorWorksState): string {
  return JSON.stringify(state);
}

{
  const start = createInitialState("quick");
  assert(cardBlockReason(start, "simplify") === null, "Simplify is usable at start");
  assert(partBlockReason(start, 11) === null, "spare part 11 is usable at start");
  assert(cardIsUsable(start, "resources") === true, "Hire crew is usable at start");
}

{
  let spent = createInitialState("standard");
  spent = playCard(spent, "simplify");
  spent = playCard(spent, "question");
  assert(spent.ap === 0, "Standard spends both Moves");
  const before = snapshot(spent);
  assert(
    cardBlockReason(spent, "simplify") === STATUS_NO_MOVES,
    "0 moves left blocks a card with the locked line",
  );
  assert(
    partBlockReason(spent, 11) === STATUS_NO_MOVES,
    "0 moves left blocks a part with the locked line",
  );
  assert(playCard(spent, "simplify") === spent, "blocked card tap leaves sim state unchanged");
  assert(snapshot(spent) === before, "0-move rejection does not mutate state");
}

{
  let era = createInitialState("quick");
  era = deletePart(era, 11);
  era = deletePart(era, 13);
  era = deletePart(era, 16);
  assert(era.deletedParts.length === 3, "three spare parts removed");
  assert(era.ap === 0, "Quick spent 3 Moves on the three spares");
  const nextQuarter = { ...era, ap: 3 };
  assert(
    partBlockReason(nextQuarter, 17) === STATUS_SPARES_GONE,
    "another spare after 3 removals shows the locked line",
  );
  assert(partIsUsable(nextQuarter, 17) === false, "fourth spare stays unusable");
}

{
  const poor: MotorWorksState = { ...createInitialState("standard"), budget: 5 };
  assert(cardBlockReason(poor, "resources") === "Need 10 budget", "Hire crew needs 10 budget");
  assert(cardBlockReason(poor, "factory") === "Need 8 budget", "Clear bottleneck needs 8 budget");
  assert(cardBlockReason(poor, "accelerate") === "Need 6 budget", "Speed up needs 6 budget");
  const almost: MotorWorksState = { ...createInitialState("standard"), budget: 11 };
  assert(cardBlockReason(almost, "automate") === "Need 12 budget", "Automate needs 12 budget");
  assert(CARD_BUDGET_COST.resources === 10, "resources cost stays 10");
  assert(CARD_BUDGET_COST.factory === 8, "factory cost stays 8");
  assert(CARD_BUDGET_COST.accelerate === 6, "accelerate cost stays 6");
  assert(CARD_BUDGET_COST.automate === 12, "automate cost stays 12");
  assert(needBudgetStatus(10) === "Need 10 budget", "budget line uses the card cost");
  const before = snapshot(poor);
  assert(playCard(poor, "resources") === poor, "short Budget does not play Hire crew");
  assert(snapshot(poor) === before, "short Budget leaves state unchanged");
}

{
  const blown = deletePart(createInitialState("quick"), 10);
  assert(blown.rud === true, "removing the injector causes RUD");
  assert(
    cardBlockReason(blown, "simplify") === STATUS_RESTORE_FIRST,
    "RUD blocks a card with Restore the part first",
  );
  assert(
    partBlockReason(blown, 11) === STATUS_RESTORE_FIRST,
    "RUD blocks a part with Restore the part first",
  );
}

{
  const removed = deletePart(createInitialState("quick"), 11);
  assert(
    partBlockReason(removed, 11) === STATUS_ALREADY_REMOVED,
    "a removed part shows That part is already removed",
  );
  assert(partIsUsable(removed, 11) === false, "removed part stays unusable");
  const before = snapshot(removed);
  assert(deletePart(removed, 11) === removed, "retapping a removed part does not change sim");
  assert(snapshot(removed) === before, "already-removed rejection leaves state unchanged");
}

{
  const start = createInitialState("quick");
  const next = playResources(start);
  assert(next !== start, "an allowed card tap still plays");
  assert(cardBlockReason(start, "question") === null, "Ask if needed stays allowed at start");
  const cards: ActionCardId[] = [
    "resources",
    "factory",
    "question",
    "simplify",
    "accelerate",
    "automate",
  ];
  for (const card of cards) {
    assert(cardIsUsable(start, card) === true, `${card} is usable on a fresh Quick run`);
  }
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works disabled-state tests passed");
