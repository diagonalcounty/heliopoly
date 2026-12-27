/**
 * Motor Works action-card copy (#401 / #415).
 * Punchy player-facing titles. No DOM. Race math stays in race.ts.
 */
import type { ActionCardId, EraId } from "./sim";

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
    1: "Bring In the Crew",
    2: "Bring In Welders",
    3: "Bring In Raptor Crew",
    4: "Bring In Line Crew",
    5: "Bring In Finish Crew",
  },
  factory: {
    1: "Unjam the Line",
    2: "Unjam the Weld Queue",
    3: "Unjam the Pipe Queue",
    4: "Unjam the Print Queue",
    5: "Unjam the Final Queue",
  },
  question: {
    1: "Do We Need This?",
    2: "Need This Bolt?",
    3: "Need This Pipe?",
    4: "Need This Shield?",
    5: "Need This Cover?",
  },
  simplify: {
    1: "Cut the Extra Steps",
    2: "Cut Extra Welds",
    3: "Cut Extra Pipes",
    4: "Cut Extra Line Steps",
    5: "Cut Extra Body Steps",
  },
  accelerate: {
    1: "Full Throttle",
    2: "Full Throttle Welding",
    3: "Full Throttle Piping",
    4: "Full Throttle Printing",
    5: "Full Throttle Finishing",
  },
  automate: {
    1: "Robots On",
    2: "Robots On Welding",
    3: "Robots On Pipes",
    4: "Robots On Printing",
    5: "Robots On Finishing",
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
    2: "Spend 8 Budget to unjam the weld queue. Flow goes up.",
    3: "Spend 8 Budget to unjam the pipe queue. Flow goes up.",
    4: "Spend 8 Budget to unjam the print queue. Flow goes up.",
    5: "Spend 8 Budget to unjam the final queue. Flow goes up.",
  },
  question: {
    1: "Ask if a part is truly needed. Reliability +4.",
    2: "Ask if a bolt is truly needed. Reliability +4.",
    3: "Ask if a pipe is truly needed. Reliability +4.",
    4: "Ask if a shield is truly needed. Reliability +4.",
    5: "Ask if a cover is truly needed. Reliability +4.",
  },
  simplify: {
    1: "Cut steps the motor does not need. Flow goes up.",
    2: "Cut extra weld steps. Flow goes up.",
    3: "Cut extra pipe steps. Flow goes up.",
    4: "Cut extra line steps. Flow goes up.",
    5: "Cut extra body steps. Flow goes up.",
  },
  accelerate: {
    1: "Spend 6 Budget. The factory works faster.",
    2: "Spend 6 Budget. Welding works faster.",
    3: "Spend 6 Budget. Piping works faster.",
    4: "Spend 6 Budget. Printing works faster.",
    5: "Spend 6 Budget. Finishing works faster.",
  },
  automate: {
    1: "Spend 12 Budget. Yank a spare part first.",
    2: "Spend 12 Budget. Yank a spare weld part first.",
    3: "Spend 12 Budget. Yank a spare pipe first.",
    4: "Spend 12 Budget. Yank a spare printed part first.",
    5: "Spend 12 Budget. Yank a spare finish part first.",
  },
};

export function eraCardCopy(era: EraId, cardId: ActionCardId): EraCardCopy {
  return {
    family: CARD_FAMILY[cardId],
    title: CARD_TITLES[cardId][era],
    blurb: CARD_BLURBS[cardId][era],
  };
}
