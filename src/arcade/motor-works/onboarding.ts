/**
 * Turn 1 coach (#392). One sentence, three taps, then gone for the session.
 */

export type CoachStep = "card" | "delete" | "hotfire";

let sessionDismissed = false;
let hotFiredThisSession = false;

export function resetOnboardingSession(): void {
  sessionDismissed = false;
  hotFiredThisSession = false;
}

/** Leaving Motor Works ends Turn 1 coaching for the rest of this page session. */
export function dismissOnboardingSession(): void {
  sessionDismissed = true;
}

export function noteFirstHotFire(): void {
  hotFiredThisSession = true;
  sessionDismissed = true;
}

export function onboardingStep(opts: {
  quarterIndex: number;
  playedCard: boolean;
  deletedPart: boolean;
  canStillDelete: boolean;
}): CoachStep | null {
  if (sessionDismissed || hotFiredThisSession) return null;
  if (opts.quarterIndex !== 0) return null;
  if (!opts.playedCard) return "card";
  if (!opts.deletedPart && opts.canStillDelete) return "delete";
  return "hotfire";
}

export function coachSentence(step: CoachStep): string {
  switch (step) {
    case "card":
      return "Tap a card to spend 1 action point and build the motor.";
    case "delete":
      return "Tap a gold spare part on the motor to delete it.";
    case "hotfire":
      return "Tap Hot-Fire to test the motor and finish this quarter.";
  }
}
