/**
 * Motor Works decision events (#393).
 * Run: npx tsx src/arcade/motor-works/events.test.ts
 */
import {
  MAIN_EVENTS,
  MARATHON_EVENTS,
  canChooseEventOption,
  decisionEvent,
  eventCostsWaived,
} from "./events";
import {
  createInitialState,
  hotFire,
  playCard,
  playSimplify,
  queueQuarterEvents,
  resolveEvent,
  type EraId,
  type GameSpeed,
  type MotorWorksState,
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

function withProgress(
  speed: GameSpeed,
  era: EraId,
  progress: number,
  extra?: Partial<MotorWorksState>,
): MotorWorksState {
  const base = createInitialState(speed);
  return {
    ...base,
    era,
    progress,
    deletedParts: [],
    qualificationQuarters: {},
    fiveStep: { ...base.fiveStep },
    firedMainEvents: extra?.firedMainEvents ? [...extra.firedMainEvents] : [],
    firedMarathonEvents: extra?.firedMarathonEvents
      ? [...extra.firedMarathonEvents]
      : [],
    pendingEvent: extra?.pendingEvent ?? null,
    budget: extra?.budget ?? base.budget,
    thrust: extra?.thrust ?? base.thrust,
    flow: extra?.flow ?? base.flow,
    reliability: extra?.reliability ?? base.reliability,
  };
}

function trigger(state: MotorWorksState): MotorWorksState {
  return queueQuarterEvents(state);
}

{
  assert(MAIN_EVENTS.length === 5, "there are 5 main era events");
  assert(MARATHON_EVENTS.length === 5, "there are 5 Marathon extra events");
  assert(MAIN_EVENTS[0]!.title === "McGregor Test-Stand Ramp", "Era 1 main event title");
  assert(MAIN_EVENTS[1]!.title === "1,000th Merlin Cadence", "Era 2 main event title");
  assert(MAIN_EVENTS[2]!.title === "SX500 Superalloy Unlock", "Era 3 main event title");
  assert(MAIN_EVENTS[3]!.title === "Starfactory 3D-Printed Subassemblies", "Era 4 main event title");
  assert(MAIN_EVENTS[4]!.title === "Premature-Automation Trap", "Era 5 main event title");
}

{
  for (const era of [1, 2, 3, 4, 5] as EraId[]) {
    const below = trigger(withProgress("standard", era, 49));
    assert(below.pendingEvent == null, `Era ${era} main event stays quiet at progress 49`);
    const ready = trigger(withProgress("standard", era, 50));
    assert(ready.pendingEvent?.kind === "main", `Era ${era} main event fires at progress 50`);
    assert(ready.pendingEvent?.era === era, `Era ${era} main event is tagged to that era`);
    const again = trigger({
      ...ready,
      pendingEvent: null,
    });
    assert(again.pendingEvent == null, `Era ${era} main event fires only once`);
    assert(again.firedMainEvents.includes(era), `Era ${era} main event is marked fired`);
  }
}

{
  const blocked = playSimplify(trigger(withProgress("standard", 1, 50)));
  const pending = trigger(withProgress("standard", 1, 50));
  assert(blocked === pending || blocked.pendingEvent != null, "cards cannot resolve while an event is pending");
  assert(playCard(pending, "simplify") === pending, "playCard is a no-op while an event is pending");
  assert(hotFire(pending) === pending, "Hot-Fire is blocked while an event is pending");
}

type Expect = {
  era: EraId;
  a: Partial<MotorWorksState> & { lockedInWaste?: number };
  b: Partial<MotorWorksState> & { lockedInWaste?: number };
};

const MAIN_EXPECT: Expect[] = [
  { era: 1, a: { flow: 28, budget: 85 }, b: { progress: 58, reliability: 76 } },
  { era: 2, a: { flow: 28, thrust: 22 }, b: { thrust: 28, flow: 16 } },
  { era: 3, a: { reliability: 88, budget: 80 }, b: { progress: 56, reliability: 77 } },
  { era: 4, a: { flow: 30, budget: 85 }, b: { reliability: 84, flow: 18 } },
  { era: 5, a: { flow: 26, reliability: 84 }, b: { flow: 12, progress: 50, lockedInWaste: 1 } },
];

{
  for (const row of MAIN_EXPECT) {
    const start = trigger(withProgress("standard", row.era, 50));
    const pickA = resolveEvent(start, "a");
    const pickB = resolveEvent(start, "b");
    assert(pickA.pendingEvent == null, `Era ${row.era} option A clears the card`);
    assert(pickB.pendingEvent == null, `Era ${row.era} option B clears the card`);
    if (row.a.flow != null) assert(pickA.flow === row.a.flow, `Era ${row.era} A Flow`);
    if (row.a.thrust != null) assert(pickA.thrust === row.a.thrust, `Era ${row.era} A Thrust`);
    if (row.a.reliability != null) {
      assert(pickA.reliability === row.a.reliability, `Era ${row.era} A Reliability`);
    }
    if (row.a.budget != null) assert(pickA.budget === row.a.budget, `Era ${row.era} A Budget`);
    if (row.b.flow != null) assert(pickB.flow === row.b.flow, `Era ${row.era} B Flow`);
    if (row.b.thrust != null) assert(pickB.thrust === row.b.thrust, `Era ${row.era} B Thrust`);
    if (row.b.reliability != null) {
      assert(pickB.reliability === row.b.reliability, `Era ${row.era} B Reliability`);
    }
    if (row.b.progress != null) assert(pickB.progress === row.b.progress, `Era ${row.era} B progress`);
    if (row.b.lockedInWaste != null) {
      assert(
        pickB.fiveStep.lockedInWaste === row.b.lockedInWaste,
        `Era ${row.era} B increments Locked-In Waste`,
      );
    }
  }
}

{
  const poor = trigger(withProgress("standard", 1, 50, { budget: 10 }));
  assert(canChooseEventOption(poor.budget, decisionEvent("main", 1)!, "a") === false, "Era 1 A disabled when Budget < 15");
  assert(canChooseEventOption(poor.budget, decisionEvent("main", 1)!, "b") === true, "Era 1 B stays available");
  assert(resolveEvent(poor, "a") === poor, "unaffordable option A is rejected");
  const picked = resolveEvent(poor, "b");
  assert(picked.pendingEvent == null, "affordable option B still resolves");
  assert(picked.reliability === 76, "option B still applies when A is unaffordable");
}

{
  const event = decisionEvent("main", 1)!;
  const bothCost = {
    ...event,
    optionB: { ...event.optionB, effect: { ...event.optionB.effect, budget: -8 } },
  };
  assert(eventCostsWaived(5, bothCost) === true, "waiver triggers when both options cost more than Budget");
  assert(eventCostsWaived(10, event) === false, "waiver stays off when the free option remains");
  assert(canChooseEventOption(5, bothCost, "a") === true, "waiver re-enables option A");
  assert(canChooseEventOption(5, bothCost, "b") === true, "waiver re-enables option B");

  const liveB = MAIN_EVENTS[0]!.optionB.effect;
  const previous = liveB.budget;
  liveB.budget = -8;
  try {
    const broke = trigger(withProgress("standard", 1, 50, { budget: 4 }));
    assert(eventCostsWaived(broke.budget, decisionEvent("main", 1)!) === true, "live Era 1 waiver when both cost");
    const waived = resolveEvent(broke, "a");
    assert(waived !== broke, "waived option A still resolves");
    assert(waived.budget === 4, "waived option A does not spend Budget");
    assert(waived.flow === 28, "waived option A still applies Flow +8");
    assert(waived.pendingEvent == null, "waived card clears");
  } finally {
    if (previous == null) delete liveB.budget;
    else liveB.budget = previous;
  }
}

{
  for (const speed of ["quick", "standard"] as GameSpeed[]) {
    for (const era of [1, 2, 3, 4, 5] as EraId[]) {
      const mid = trigger(withProgress(speed, era, 25));
      assert(mid.pendingEvent == null, `${speed} Era ${era} never fires a Marathon extra at progress 25`);
      const half = trigger(withProgress(speed, era, 50));
      assert(half.pendingEvent?.kind === "main", `${speed} Era ${era} still fires the main event`);
    }
  }
}

{
  for (const era of [1, 2, 3, 4, 5] as EraId[]) {
    const below = trigger(withProgress("marathon", era, 24));
    assert(below.pendingEvent == null, `Marathon Era ${era} extra stays quiet at progress 24`);
    const extra = trigger(withProgress("marathon", era, 25));
    assert(extra.pendingEvent?.kind === "marathon", `Marathon Era ${era} extra fires at progress 25`);
    const resolved = resolveEvent(extra, "b");
    assert(resolved.pendingEvent == null, `Marathon Era ${era} extra resolves before the main event`);
    const again = trigger({ ...resolved, progress: 25, pendingEvent: null });
    assert(again.pendingEvent == null, `Marathon Era ${era} extra fires only once`);
  }

  const both = trigger(withProgress("marathon", 1, 50));
  assert(both.pendingEvent?.kind === "marathon", "Marathon extra fires before the main event at progress 50");
  const afterExtra = resolveEvent(both, "b");
  assert(afterExtra.pendingEvent?.kind === "main", "main event follows the Marathon extra in the same quarter");
}

type MarathonExpect = {
  era: EraId;
  a: Partial<MotorWorksState>;
  b: Partial<MotorWorksState>;
};

const MARATHON_EXPECT: MarathonExpect[] = [
  { era: 1, a: { progress: 28, budget: 70 }, b: { reliability: 83, flow: 17 } },
  { era: 2, a: { thrust: 25, budget: 68 }, b: { reliability: 84, thrust: 18 } },
  { era: 3, a: { reliability: 85, budget: 68 }, b: { flow: 24, reliability: 76 } },
  { era: 4, a: { reliability: 86, budget: 65 }, b: { flow: 26, reliability: 77 } },
  { era: 5, a: { flow: 26, budget: 65 }, b: { thrust: 24, flow: 17 } },
];

{
  for (const row of MARATHON_EXPECT) {
    const start = trigger(withProgress("marathon", row.era, 25));
    const pickA = resolveEvent(start, "a");
    const pickB = resolveEvent(start, "b");
    if (row.a.progress != null) {
      assert(pickA.progress === row.a.progress, `Marathon Era ${row.era} A progress`);
    }
    if (row.a.budget != null) assert(pickA.budget === row.a.budget, `Marathon Era ${row.era} A Budget`);
    if (row.a.thrust != null) assert(pickA.thrust === row.a.thrust, `Marathon Era ${row.era} A Thrust`);
    if (row.a.reliability != null) {
      assert(pickA.reliability === row.a.reliability, `Marathon Era ${row.era} A Reliability`);
    }
    if (row.a.flow != null) assert(pickA.flow === row.a.flow, `Marathon Era ${row.era} A Flow`);
    if (row.b.reliability != null) {
      assert(pickB.reliability === row.b.reliability, `Marathon Era ${row.era} B Reliability`);
    }
    if (row.b.flow != null) assert(pickB.flow === row.b.flow, `Marathon Era ${row.era} B Flow`);
    if (row.b.thrust != null) assert(pickB.thrust === row.b.thrust, `Marathon Era ${row.era} B Thrust`);
  }
}

{
  const clamped = resolveEvent(
    trigger(withProgress("standard", 2, 50, { flow: 2 })),
    "b",
  );
  assert(clamped.flow === 0, "event Flow clamps at 0");
  const high = resolveEvent(
    trigger(withProgress("standard", 1, 50, { flow: 96 })),
    "a",
  );
  assert(high.flow === 100, "event Flow clamps at 100");
}

{
  let s = createInitialState("standard");
  s = playSimplify(s);
  s = playSimplify(s);
  s = hotFire(s);
  s = playSimplify(s);
  s = playSimplify(s);
  s = hotFire(s);
  s = playSimplify(s);
  s = playSimplify(s);
  s = hotFire(s);
  s = playSimplify(s);
  assert(s.progress >= 50, "scripted Standard simplifies cross progress 50");
  s = hotFire(s);
  assert(s.pendingEvent?.kind === "main", "main event fires at the start of the next quarter");
  assert(s.quarterIndex === 4, "event fires after the quarter advances");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works event tests passed");
