/**
 * Unused-move nudge selector (#397).
 * Run: npx tsx src/arcade/motor-works/nudge.test.ts
 */
import { coachNudge } from "./nudge";
import { createInitialState, playResources } from "./sim";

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
  const start = createInitialState("quick");
  const nudge = coachNudge(start);
  assert(nudge.movesLeft === true, "fresh run has moves left");
  assert(
    nudge.laggingGauge === "thrust",
    "Era 1 start ties Thrust and Flow 10 below need, so Thrust wins",
  );
}

{
  const afterCrew = playResources(createInitialState("standard"));
  const nudge = coachNudge(afterCrew);
  assert(nudge.movesLeft === true, "Standard still has 1 Move after Hire crew");
  assert(afterCrew.thrust === 28, "Hire crew raises Thrust to 28");
  assert(
    nudge.laggingGauge === "flow",
    "after Thrust 28 / 30, Flow 20 / 30 is furthest behind",
  );
}

{
  const tied = {
    ...createInitialState("standard"),
    thrust: 25,
    flow: 25,
    reliability: 80,
  };
  assert(
    coachNudge(tied).laggingGauge === "thrust",
    "Thrust and Flow both 5 below need: Thrust wins the tie",
  );
}

{
  const flowReliability = {
    ...createInitialState("standard"),
    thrust: 30,
    flow: 20,
    reliability: 40,
  };
  assert(
    coachNudge(flowReliability).laggingGauge === "flow",
    "Flow 10 below beats Reliability 10 below",
  );
}

{
  const reliabilityOnly = {
    ...createInitialState("standard"),
    thrust: 30,
    flow: 30,
    reliability: 40,
  };
  assert(
    coachNudge(reliabilityOnly).laggingGauge === "reliability",
    "Reliability is lagging when Thrust and Flow already meet need",
  );
}

{
  const ready = {
    ...createInitialState("standard"),
    thrust: 30,
    flow: 30,
    reliability: 50,
    ap: 1,
  };
  const nudge = coachNudge(ready);
  assert(nudge.movesLeft === true, "ready gauges can still have a Move left");
  assert(nudge.laggingGauge === null, "no lagging gauge when every need is met");
}

{
  const spent = { ...createInitialState("quick"), ap: 0 };
  const nudge = coachNudge(spent);
  assert(nudge.movesLeft === false, "0 Moves left turns the unused-move flag off");
  assert(nudge.laggingGauge === "thrust", "lagging gauge is still reported at 0 Moves");
}

{
  const start = createInitialState("quick");
  const beforeAp = start.ap;
  coachNudge(start);
  assert(start.ap === beforeAp, "coachNudge never spends a Move");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works nudge tests passed");
