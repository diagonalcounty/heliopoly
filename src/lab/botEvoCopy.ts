/**
 * Player-facing Bot Evolution copy (#247 / #249).
 * First-play: state the job. Never contrast an unshown system
 * (blast, battery, save-as-slogan, C3).
 */
import type { BotStage } from "./botEvolution";

export const BOTEVO_TITLE = "Make a bigger bot";
export const BOTEVO_SAVE_ARIA = "Joins to the next level";

/** Resume gate (#301). Early reader; the line stays under 50 characters. */
export const BOTEVO_RESUME_LINE = "You have a game saved on this device.";
export const BOTEVO_KEEP_GOING = "Keep going";
export const BOTEVO_START_OVER = "Start over";

export function connectLabel(n: number): string {
  return `Join ${n}`;
}

export interface StageTeach {
  /** Clerk card heading. */
  title: string;
  /** Clerk card body (HTML; a few words at most, visuals carry the lesson). */
  bodyHtml: string;
  /** Begin on first bay; Continue on later bays. */
  action: "Begin" | "Continue";
}

const WORD: Record<BotStage, string> = {
  3: "three",
  4: "four",
  5: "five",
  6: "six",
};

export function stageTeach(n: BotStage, isContinue: boolean): StageTeach {
  const word = WORD[n];
  if (n === 3) {
    return {
      title: "Join three bots",
      bodyHtml: "Tap a column.",
      action: isContinue ? "Continue" : "Begin",
    };
  }
  return {
    title: `Join ${word}`,
    bodyHtml: n === 6 ? "Widest board." : "Wider board.",
    action: "Continue",
  };
}

export function playHint(n: number): string {
  return `Tap a column. Join ${n}.`;
}
