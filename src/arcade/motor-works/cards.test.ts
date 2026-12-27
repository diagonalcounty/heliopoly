/**
 * Motor Works punchy card copy (#415).
 * Run: npx tsx src/arcade/motor-works/cards.test.ts
 */
import { eraCardCopy } from "./cards";
import type { ActionCardId, EraId } from "./sim";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

const CARD_IDS: ActionCardId[] = [
  "resources",
  "factory",
  "question",
  "simplify",
  "accelerate",
  "automate",
];

const ERA1: Record<ActionCardId, string> = {
  resources: "Bring In the Crew",
  factory: "Unjam the Line",
  question: "Do We Need This?",
  simplify: "Cut the Extra Steps",
  accelerate: "Full Throttle",
  automate: "Robots On",
};

{
  for (const cardId of CARD_IDS) {
    assert(
      eraCardCopy(1, cardId).title === ERA1[cardId],
      `Era 1 ${cardId} title is ${ERA1[cardId]}`,
    );
  }
}

{
  const banned = [
    "Hire crew",
    "Clear bottleneck",
    "Ask if needed",
    "Simplify",
    "Speed up",
    "Automate",
  ];
  for (const era of [1, 2, 3, 4, 5] as EraId[]) {
    for (const cardId of CARD_IDS) {
      const title = eraCardCopy(era, cardId).title;
      assert(title.length > 0, `Era ${era} ${cardId} title is non-empty`);
      assert(
        !banned.includes(title),
        `Era ${era} ${cardId} title is not office jargon (${title})`,
      );
    }
  }
}

{
  for (const cardId of CARD_IDS) {
    assert(
      eraCardCopy(1, cardId).title !== eraCardCopy(3, cardId).title,
      `Era 1 and Era 3 ${cardId} titles differ`,
    );
  }
}

assert(
  eraCardCopy(1, "resources").blurb === "Spend 10 Budget. Thrust goes up.",
  "Era 1 crew blurb still names the Budget and Thrust effect",
);
assert(
  eraCardCopy(1, "factory").blurb === "Spend 8 Budget. Flow goes up.",
  "Era 1 factory blurb still names the Budget and Flow effect",
);

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works card copy tests passed");
