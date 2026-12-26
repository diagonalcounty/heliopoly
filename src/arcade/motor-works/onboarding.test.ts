/**
 * Turn 1 onboarding selector (#392).
 * Run: npx tsx src/arcade/motor-works/onboarding.test.ts
 */
import {
  coachSentence,
  dismissOnboardingSession,
  noteFirstHotFire,
  onboardingStep,
  resetOnboardingSession,
} from "./onboarding";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

resetOnboardingSession();
assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: false,
    deletedPart: false,
    canStillDelete: true,
  }) === "card",
  "Turn 1 starts by asking the player to tap a card",
);
assert(
  coachSentence("card").split(".").filter(Boolean).length === 1,
  "card coach is one sentence",
);

assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: true,
    deletedPart: false,
    canStillDelete: true,
  }) === "delete",
  "after a card, coach asks to delete a spare part",
);

assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: true,
    deletedPart: true,
    canStillDelete: true,
  }) === "hotfire",
  "after a deletion, coach asks to Hot-Fire",
);

assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: true,
    deletedPart: false,
    canStillDelete: false,
  }) === "hotfire",
  "if no Moves remain to delete, coach skips ahead to Hot-Fire",
);

assert(
  onboardingStep({
    quarterIndex: 1,
    playedCard: false,
    deletedPart: false,
    canStillDelete: true,
  }) === null,
  "Turn 2 never shows the coach",
);

noteFirstHotFire();
assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: false,
    deletedPart: false,
    canStillDelete: true,
  }) === null,
  "coach stays gone after the first Hot-Fire, even if quarter resets",
);

resetOnboardingSession();
dismissOnboardingSession();
assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: false,
    deletedPart: false,
    canStillDelete: true,
  }) === null,
  "leaving Motor Works hides the coach for the rest of the session",
);

resetOnboardingSession();
assert(
  onboardingStep({
    quarterIndex: 0,
    playedCard: false,
    deletedPart: false,
    canStillDelete: true,
  }) === "card",
  "reset restores Turn 1 coaching",
);

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works onboarding tests passed");
