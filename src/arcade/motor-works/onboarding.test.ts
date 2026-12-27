/**
 * Multi-turn visual coach (#397).
 * Run: npx tsx src/arcade/motor-works/onboarding.test.ts
 */
import {
  GUIDE_DATE_SENTENCE,
  GUIDE_DISMISSED_VALUE,
  GUIDE_HOTFIRE_SENTENCE,
  GUIDE_SPARE_SENTENCE,
  GUIDE_STORAGE_KEY,
  GUIDE_WATCH_SENTENCE,
  changedGuideGauge,
  clearGuideDismissal,
  dismissGuide,
  guideCoach,
  isGuideDismissed,
  pickMovesSentence,
} from "./onboarding";
import type { KeyValueStore } from "./storage";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

function memoryStore(initial?: Record<string, string>): KeyValueStore & {
  data: Record<string, string>;
} {
  const data = { ...(initial ?? {}) };
  return {
    data,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
}

function throwingStore(): KeyValueStore {
  return {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
}

const q0Start = {
  dismissed: false,
  quarterIndex: 0,
  movesLeft: 3,
  movesMadeThisQuarter: 0,
  awaitingDateCheck: false,
  quarter0SparePending: false,
};

assert(
  guideCoach(q0Start)?.sentence === "Pick a card. You get 3 Moves this quarter.",
  "fresh Quick quarter asks the player to pick a move with live remaining moves",
);
assert(
  pickMovesSentence(2) === "Pick a card. You get 2 Moves this quarter.",
  "Standard remaining moves fill the pick sentence",
);
assert(
  guideCoach({ ...q0Start, movesLeft: 2 })?.step === "pick",
  "quarter 0 starts on pick",
);

assert(
  guideCoach({
    ...q0Start,
    movesLeft: 2,
    movesMadeThisQuarter: 1,
    quarter0SparePending: true,
  })?.sentence === GUIDE_SPARE_SENTENCE,
  "quarter 0 keeps Turn 1 spare-part guidance after the first move",
);

assert(
  guideCoach({
    ...q0Start,
    quarterIndex: 1,
    movesLeft: 2,
    movesMadeThisQuarter: 1,
  })?.sentence === GUIDE_WATCH_SENTENCE,
  "after the first successful move, coach asks the player to look at the motor",
);

assert(
  guideCoach({
    ...q0Start,
    movesLeft: 0,
    movesMadeThisQuarter: 3,
  })?.sentence === GUIDE_HOTFIRE_SENTENCE,
  "0 moves left coaches Hot-Fire",
);

assert(
  guideCoach({
    ...q0Start,
    quarterIndex: 1,
    movesLeft: 1,
    movesMadeThisQuarter: 2,
  })?.step === "hotfire",
  "after at least one watched move, coach points at Hot-Fire even if a move remains",
);

assert(
  guideCoach({
    ...q0Start,
    quarterIndex: 1,
    awaitingDateCheck: true,
  })?.sentence === GUIDE_DATE_SENTENCE,
  "after Hot-Fire the coach asks the player to check SpaceX's date",
);

assert(
  guideCoach({ ...q0Start, quarterIndex: 2 })?.step === "pick",
  "quarter index 2 still shows the coach",
);
assert(
  guideCoach({ ...q0Start, quarterIndex: 3 }) === null,
  "quarter index 3 hides the coach",
);
assert(
  guideCoach({ ...q0Start, dismissed: true }) === null,
  "Skip hides the coach",
);
assert(
  guideCoach({ ...q0Start, quarterIndex: 3, awaitingDateCheck: true })?.step ===
    "date",
  "the date check still shows after quarter 2 Hot-Fire",
);

assert(
  pickMovesSentence(3).split(".").filter(Boolean).length === 2,
  "pick coach is two short clauses in one line",
);
assert(
  GUIDE_WATCH_SENTENCE.split(".").filter(Boolean).length === 2,
  "watch coach stays one short line",
);
assert(
  !GUIDE_WATCH_SENTENCE.includes("Watch the numbers"),
  "watch coach never says Watch the numbers",
);
assert(
  !GUIDE_HOTFIRE_SENTENCE.includes("moves the date forward"),
  "Hot-Fire coach never says moves the date forward",
);
assert(
  !GUIDE_WATCH_SENTENCE.toLowerCase().includes("watch the"),
  "watch coach never asks the player to watch numbers or gauges",
);

assert(changedGuideGauge({ thrust: 8, flow: 0, reliability: 0, build: 10 }) === "thrust", "crew hire highlights Thrust");
assert(changedGuideGauge({ thrust: 0, flow: 4, reliability: 0, build: 8 }) === "flow", "Simplify highlights Flow");
assert(
  changedGuideGauge({ thrust: 0, flow: 0, reliability: 4, build: 4 }) === "reliability",
  "Ask if needed highlights Reliability",
);
assert(
  changedGuideGauge({ thrust: 0, flow: 6, reliability: -8, build: 0 }) === "flow",
  "spare removal highlights Flow first",
);

{
  const store = memoryStore();
  assert(isGuideDismissed(store) === false, "missing storage means the coach is not dismissed");
  dismissGuide(store);
  assert(store.data[GUIDE_STORAGE_KEY] === GUIDE_DISMISSED_VALUE, "Skip writes dismissed");
  assert(isGuideDismissed(store) === true, "dismissed value keeps the coach off");
  clearGuideDismissal(store);
  assert(isGuideDismissed(store) === false, "Show the coach again clears dismissal");
}

{
  const corrupt = memoryStore({ [GUIDE_STORAGE_KEY]: "nope" });
  assert(isGuideDismissed(corrupt) === false, "invalid storage means the coach is not dismissed");
  assert(isGuideDismissed(null) === false, "unavailable storage means the coach is not dismissed");
  assert(isGuideDismissed(throwingStore()) === false, "throwing storage means the coach is not dismissed");
  let threw = false;
  try {
    dismissGuide(throwingStore());
    clearGuideDismissal(throwingStore());
    dismissGuide(null);
  } catch {
    threw = true;
  }
  assert(threw === false, "blocked storage writes do not throw");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works onboarding tests passed");
