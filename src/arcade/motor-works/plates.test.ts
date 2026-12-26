/**
 * Era patent-plate selector (#392).
 * Run: npx tsx src/arcade/motor-works/plates.test.ts
 */
import { ERA_PLATE_FALLBACK, ERA_PLATE_SRC, eraPlateSrc } from "./plates";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

assert(eraPlateSrc(1) === "/arcade/motor-works/fig1-merlin1a.jpg", "Era 1 → fig1-merlin1a.jpg");
assert(eraPlateSrc(2) === "/arcade/motor-works/fig2-merlin1d.jpg", "Era 2 → fig2-merlin1d.jpg");
assert(eraPlateSrc(3) === "/arcade/motor-works/fig3-raptor1.jpg", "Era 3 → fig3-raptor1.jpg");
assert(eraPlateSrc(4) === "/arcade/motor-works/fig4-raptor2.jpg", "Era 4 → fig4-raptor2.jpg");
assert(eraPlateSrc(5) === "/arcade/motor-works/fig5-raptor3.jpg", "Era 5 → fig5-raptor3.jpg");

assert(ERA_PLATE_SRC[1] === eraPlateSrc(1), "ERA_PLATE_SRC[1] matches selector");
assert(ERA_PLATE_SRC[5] === eraPlateSrc(5), "ERA_PLATE_SRC[5] matches selector");
assert(eraPlateSrc(0) === ERA_PLATE_FALLBACK, "unknown era falls back to v1 cutaway");
assert(eraPlateSrc(6) === ERA_PLATE_FALLBACK, "era 6 falls back to v1 cutaway");

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works plate tests passed");
