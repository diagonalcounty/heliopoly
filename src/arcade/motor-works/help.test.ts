/**
 * Locked tap-to-explain sentences (#397).
 * Run: npx tsx src/arcade/motor-works/help.test.ts
 */
import { HELP_LEGEND, HELP_TOPICS, helpAriaLabel, isHelpId } from "./help";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

assert(
  HELP_TOPICS.thrust.sentence ===
    "Thrust is how hard the motor pushes. A bigger number means a stronger push.",
  "Thrust sentence is locked",
);
assert(
  HELP_TOPICS.flow.sentence ===
    "Flow is how fast the factory can build. Clear a slow spot to raise it.",
  "Flow sentence is locked",
);
assert(
  HELP_TOPICS.reliability.sentence ===
    "Reliability is how likely the motor is to fire without blowing up.",
  "Reliability sentence is locked",
);
assert(
  HELP_TOPICS.budget.sentence ===
    "Budget is the money you can spend on crew and factory upgrades.",
  "Budget sentence is locked",
);
assert(
  HELP_TOPICS.moves.sentence ===
    "Moves are how many actions you can take before Hot-Fire.",
  "Moves sentence is locked",
);
assert(
  HELP_TOPICS.bottleneck.sentence ===
    "A bottleneck is the slowest spot in the factory. Clearing it helps work move faster.",
  "Bottleneck sentence is locked",
);
assert(
  HELP_TOPICS.question.sentence ===
    "This asks if a part is truly needed. If it is not, the motor gets more reliable.",
  "Do We Need This? keeps the locked Question Requirement sentence",
);
assert(
  HELP_TOPICS.simplify.sentence ===
    "Cut the Extra Steps means drop work the motor does not need, so the factory moves faster.",
  "Cut the Extra Steps sentence is locked",
);
assert(
  HELP_TOPICS.rud.sentence ===
    "RUD means Rapid Unscheduled Disassembly — a Kaboom on the test stand. Put the part back and fire again.",
  "RUD sentence is locked",
);
assert(
  HELP_TOPICS.eraGoal.sentence ===
    'This engine is ready when Build is 100% and Thrust, Flow, and Reliability each reach the number shown as "need".',
  "Era goal sentence is locked",
);
assert(helpAriaLabel("thrust") === "What is Thrust?", "Thrust chip accessible name");
assert(
  helpAriaLabel("question") === "What is Do We Need This?",
  "Do We Need This chip accessible name",
);
assert(isHelpId("thrust") === true, "thrust is a help id");
assert(isHelpId("nope") === false, "unknown help id is rejected");
assert(Object.keys(HELP_TOPICS).length === 10, "exactly 10 help topics");
assert(HELP_LEGEND.length === 10, "help legend lists every topic");
assert(
  HELP_LEGEND.every((id) => isHelpId(id) && HELP_TOPICS[id].id === id),
  "help legend ids match topics",
);
assert(new Set(HELP_LEGEND).size === HELP_LEGEND.length, "help legend has no duplicates");

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works help tests passed");
