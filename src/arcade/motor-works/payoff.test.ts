/**
 * Motor Works visual payoff helpers (#415).
 * Run: npx tsx src/arcade/motor-works/payoff.test.ts
 */
import {
  KABOOM_CALLOUT,
  LIGHTER_CALLOUT,
  PAYOFF_MS,
  cardPayoffKind,
  hotFireKaboomStatus,
  kaboomLogLabel,
  payoffCueLabel,
  payoffStage,
  requiredKaboomStatus,
  spareYankStatus,
} from "./payoff";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

assert(PAYOFF_MS === 900, "payoff beat lasts 900ms");
assert(LIGHTER_CALLOUT === "Lighter!", "spare yank callout is Lighter!");
assert(KABOOM_CALLOUT === "Kaboom!", "required-part callout is Kaboom!");
assert(kaboomLogLabel(0) === "Kabooms: 0", "Kaboom Log starts at 0");
assert(kaboomLogLabel(1) === "Kabooms: 1", "Kaboom Log reads Kabooms: 1");
assert(kaboomLogLabel(4.8) === "Kabooms: 4", "Kaboom Log floors a fractional count");
assert(kaboomLogLabel(-2) === "Kabooms: 0", "Kaboom Log never goes negative");

assert(cardPayoffKind("resources") === "resources", "crew card maps to crew payoff");
assert(payoffStage("resources") === "cutaway", "crew payoff plays on the cutaway");
assert(payoffStage("question") === "cutaway", "question payoff plays on the cutaway");
assert(payoffStage("simplify") === "cutaway", "snip payoff plays on the cutaway");
assert(payoffStage("spareYank") === "cutaway", "spare yank plays on the cutaway");
assert(payoffStage("factory") === "factory", "unjam payoff plays on the factory line");
assert(payoffStage("accelerate") === "factory", "throttle payoff plays on the factory line");
assert(payoffStage("automate") === "factory", "robot payoff plays on the factory line");
assert(payoffCueLabel("resources") === "Crew rolling a part in", "crew cue names the cutaway action");
assert(payoffCueLabel("question") === "Checking if we need this", "question cue names the cutaway action");
assert(payoffCueLabel("simplify") === "Cutting the extra steps", "simplify cue names the cutaway action");

assert(
  spareYankStatus("sensor bracket") === "Lighter! The sensor bracket is in the scrap bin.",
  "spare yank status names the scrap bin",
);
assert(
  requiredKaboomStatus("injector").includes("Kaboom!"),
  "required-part status is a Kaboom, not a scolding error",
);
assert(
  !requiredKaboomStatus("injector").toLowerCase().includes("error"),
  "required-part status never says error",
);
assert(
  hotFireKaboomStatus().includes("Kaboom!"),
  "Hot-Fire RUD status is a Kaboom",
);

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works payoff tests passed");
