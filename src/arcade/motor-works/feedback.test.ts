/**
 * Motor Works gauge deltas, next-engine goal, and Moves copy (#400).
 * Run: npx tsx src/arcade/motor-works/feedback.test.ts
 */
import {
  engineGateLabel,
  gaugeDeltas,
  gaugeFillPercent,
  gaugeNeedLabel,
  hasGaugeDelta,
  movesLeftLabel,
  movesLeftPillLabel,
  movesReadyLabel,
  nextEngineGoal,
  signedDeltaLabel,
} from "./feedback";
import {
  createInitialState,
  deletePart,
  playResources,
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

{
  const before = createInitialState();
  const after = playResources(before);
  const deltas = gaugeDeltas(before, after);
  assert(deltas.thrust === 8, "crew hire is +8 Thrust");
  assert(deltas.budget === -10, "crew hire spends 10 Budget");
  assert(deltas.build === 10, "crew hire on Standard is +10 Build");
  assert(hasGaugeDelta(deltas), "crew hire reports a gauge change");
}

{
  const before = createInitialState();
  const after = deletePart(before, 11);
  const deltas = gaugeDeltas(before, after);
  assert(deltas.flow === 6, "spare removal is +6 Flow");
  assert(deltas.reliability === -8, "spare removal is −8 Reliability");
  assert(deltas.thrust === 0, "spare removal leaves Thrust unchanged");
  assert(deltas.build === 0, "spare removal leaves Build unchanged");
}

{
  const state = createInitialState();
  const deltas = gaugeDeltas(state, state);
  assert(deltas.thrust === 0, "no-change Thrust is 0");
  assert(deltas.flow === 0, "no-change Flow is 0");
  assert(deltas.reliability === 0, "no-change Reliability is 0");
  assert(deltas.build === 0, "no-change Build is 0");
  assert(deltas.budget === 0, "no-change Budget is 0");
  assert(!hasGaugeDelta(deltas), "no-change case reports no gauge delta");
}

{
  const start = nextEngineGoal(createInitialState());
  assert(start.motor === "Merlin 1A", "Era 1 next engine is Merlin 1A");
  assert(start.progress === 0, "Era 1 start Build is 0%");
  assert(start.thrust.current === 20, "Era 1 start Thrust current is 20");
  assert(start.thrust.need === 30, "Era 1 start Thrust need is 30");
  assert(start.thrust.met === false, "Era 1 start Thrust is not met");
  assert(
    engineGateLabel("Thrust", start.thrust) === "Thrust 20 / 30",
    "Era 1 start reads Thrust 20 / 30",
  );
  assert(start.flow.current === 20 && start.flow.need === 30, "Era 1 start Flow is 20 / 30");
  assert(start.reliability.met === true, "Era 1 start Reliability is already met");
  assert(
    engineGateLabel("Reliability", start.reliability) === "Reliability Ready",
    "already-met Reliability reads Ready",
  );
}

{
  const ready = nextEngineGoal({
    ...createInitialState(),
    thrust: 30,
    flow: 30,
    reliability: 50,
    progress: 40,
  });
  assert(ready.thrust.met === true, "Thrust 30 meets the Era 1 gate");
  assert(ready.flow.met === true, "Flow 30 meets the Era 1 gate");
  assert(ready.reliability.met === true, "Reliability 50 meets the Era 1 gate");
  assert(engineGateLabel("Thrust", ready.thrust) === "Thrust Ready", "met Thrust reads Ready");
}

{
  assert(movesLeftLabel(2) === "2 Moves left", "plural Moves left");
  assert(movesLeftLabel(1) === "1 Move left", "singular Move left");
  assert(movesLeftLabel(0) === "0 Moves left", "zero Moves left");
  assert(movesLeftLabel(3) === "3 Moves left", "Quick shows 3 Moves left");
  assert(movesLeftPillLabel(3) === "3 Moves Left", "pill uses title-case Moves Left");
  assert(movesLeftPillLabel(1) === "1 Move Left", "singular pill is 1 Move Left");
  assert(movesReadyLabel(2) === "2 Moves ready", "Standard Hot-Fire restores 2 Moves");
  assert(movesReadyLabel(3) === "3 Moves ready", "Quick Hot-Fire restores 3 Moves");
  assert(signedDeltaLabel(8, "Thrust") === "+8 Thrust", "positive pop uses +");
  assert(signedDeltaLabel(-8, "Reliability") === "−8 Reliability", "negative pop uses minus");
}

{
  const start = nextEngineGoal(createInitialState());
  assert(gaugeFillPercent(20, 30) === 67, "Thrust 20 / 30 fills about two-thirds");
  assert(gaugeFillPercent(80, 50) === 100, "over-gate Reliability fills the bar");
  assert(gaugeFillPercent(0, 100) === 0, "empty Build fills none of the bar");
  assert(gaugeFillPercent(40, 0) === 100, "a zero need counts as full");
  assert(
    gaugeNeedLabel("Thrust", start.thrust) === "Thrust 20 / 30",
    "unmet gauge need reads current / need",
  );
  assert(
    gaugeNeedLabel("Reliability", start.reliability) === "Reliability Ready",
    "met gauge need reads Ready",
  );
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works feedback tests passed");
