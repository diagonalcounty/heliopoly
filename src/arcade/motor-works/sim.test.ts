/**
 * Motor Works v1 simulation (#391).
 * Run: npx tsx src/arcade/motor-works/sim.test.ts
 */
import {
  AP_PER_QUARTER,
  ERAS,
  INCOME_PER_QUARTER,
  START_BUDGET,
  START_FLOW,
  START_RELIABILITY,
  canHotFire,
  createInitialState,
  deletePart,
  eraBenchmark,
  fiveStepGrade,
  formatQuarter,
  gatesMet,
  hotFire,
  playAccelerate,
  playAutomate,
  playCard,
  playFactory,
  playQuestion,
  playResources,
  playSimplify,
  resolveEvent,
  restorePart,
  timelineDelta,
  victoryDelta,
  type ActionCardId,
  type MotorWorksState,
  type PartId,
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

function snapshot(state: MotorWorksState): string {
  return JSON.stringify(state);
}

function freezeDeep<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      freezeDeep(child);
    }
  }
  return value;
}

function hotFireTimes(state: MotorWorksState, n: number): MotorWorksState {
  let next = state;
  for (let i = 0; i < n; i++) next = hotFire(next);
  return next;
}

function spendQuarterOn(
  state: MotorWorksState,
  card: ActionCardId,
): MotorWorksState {
  let next = playCard(state, card);
  next = playCard(next, card);
  return hotFire(next);
}

function clearEvents(state: MotorWorksState): MotorWorksState {
  let next = state;
  let guard = 0;
  while (next.pendingEvent && guard < 4) {
    guard++;
    next = resolveEvent(next, "b");
  }
  return next;
}

function hotFireClear(state: MotorWorksState): MotorWorksState {
  return clearEvents(hotFire(state));
}

{
  const s = createInitialState();
  assert(s.quarterIndex === 0, "starts at quarter index 0");
  assert(formatQuarter(s.quarterIndex) === "Q1 2002", "starts Q1 2002");
  assert(s.ap === 2, "starts with 2 AP");
  assert(s.era === 1, "starts Era 1");
  assert(s.budget === 100, "starts Budget 100");
  assert(s.thrust === 20, "starts Thrust 20");
  assert(s.flow === 20, "starts Flow 20");
  assert(s.reliability === 80, "starts Reliability 80");
  assert(s.progress === 0, "starts progress 0");
  assert(s.motorsBuilt === 0, "starts motorsBuilt 0");
  assert(s.rud === false, "starts rud false");
  assert(s.deletedParts.length === 0, "starts with no deleted parts");
  assert(s.phase === "playing", "starts in playing");
  assert(eraBenchmark(1).motor === "Merlin 1A", "Era 1 is Merlin 1A");
}

{
  assert(formatQuarter(0) === "Q1 2002", "0 → Q1 2002");
  assert(formatQuarter(46) === "Q3 2013", "46 → Q3 2013");
  assert(formatQuarter(97) === "Q2 2026", "97 → Q2 2026");
}

{
  const start = createInitialState();
  const afterOne = playResources(start);
  assert(afterOne.ap === 1, "Resources spends exactly 1 AP");
  assert(afterOne.budget === 90, "Resources costs 10 Budget");
  assert(afterOne.thrust === 28, "Resources Thrust +8");
  assert(afterOne.progress === 10, "Resources progress +10");

  const afterTwo = playFactory(afterOne);
  assert(afterTwo.ap === 0, "second card spends the last AP");
  const third = playSimplify(afterTwo);
  assert(third === afterTwo, "third action in the same quarter is rejected");
  assert(third.ap === 0, "rejected third action leaves AP at 0");

  const nextQuarter = hotFireClear(afterTwo);
  assert(nextQuarter.ap === AP_PER_QUARTER, "advancing the quarter resets AP to 2");
  assert(
    nextQuarter.budget === afterTwo.budget + INCOME_PER_QUARTER,
    "advancing the quarter adds +15 Budget",
  );
  assert(nextQuarter.quarterIndex === 1, "Hot-Fire advances the quarter");
  assert(formatQuarter(nextQuarter.quarterIndex) === "Q2 2002", "Q2 2002 after first Hot-Fire");
}

{
  const poor: MotorWorksState = { ...createInitialState(), budget: 9 };
  const frozen = freezeDeep({
    ...poor,
    deletedParts: [...poor.deletedParts],
    qualificationQuarters: { ...poor.qualificationQuarters },
    fiveStep: { ...poor.fiveStep },
  });
  const before = snapshot(frozen);
  const rejectedResources = playResources(frozen);
  assert(rejectedResources === frozen, "Resources rejected when Budget < 10");
  assert(snapshot(frozen) === before, "rejected Resources leaves state unchanged");

  const budget7 = freezeDeep({
    ...createInitialState(),
    budget: 7,
    deletedParts: [] as PartId[],
    qualificationQuarters: {},
    fiveStep: { ...createInitialState().fiveStep },
  });
  assert(playFactory(budget7) === budget7, "Factory Floor rejected when Budget < 8");

  const budget5 = freezeDeep({
    ...createInitialState(),
    budget: 5,
    deletedParts: [] as PartId[],
    qualificationQuarters: {},
    fiveStep: { ...createInitialState().fiveStep },
  });
  assert(playAccelerate(budget5) === budget5, "Accelerate rejected when Budget < 6");

  const budget11 = freezeDeep({
    ...createInitialState(),
    budget: 11,
    deletedParts: [] as PartId[],
    qualificationQuarters: {},
    fiveStep: { ...createInitialState().fiveStep },
  });
  assert(playAutomate(budget11) === budget11, "Automate rejected when Budget < 12");
}

{
  let s = createInitialState();
  // Raise thrust and flow to Era 1 gates, then fill progress.
  s = playResources(s);
  s = playResources(s);
  s = hotFireClear(s);
  s = playFactory(s);
  s = playFactory(s);
  s = hotFireClear(s);
  while (s.progress < 100) {
    if (s.pendingEvent) s = clearEvents(s);
    else if (s.ap === 0) s = hotFireClear(s);
    else s = playSimplify(s);
  }
  assert(s.progress === 100, "scripted Era 1 run reaches progress 100");
  assert(s.thrust >= 30, "scripted Era 1 run meets Thrust gate");
  assert(s.flow >= 30, "scripted Era 1 run meets Flow gate");
  assert(s.reliability >= 50, "scripted Era 1 run meets Reliability gate");
  assert(gatesMet(s), "Era 1 gates are met before Hot-Fire");
  const qualifyAt = s.quarterIndex;
  s = hotFireClear(s);
  assert(s.era === 2, "qualifying Era 1 advances to Era 2");
  assert(s.motorsBuilt === 1, "qualifying Era 1 builds one motor");
  assert(s.progress === 0, "new era resets build progress");
  assert(s.deletedParts.length === 0, "new era restores deleted parts");
  assert(
    s.qualificationQuarters[1] === qualifyAt,
    "Era 1 qualification quarter is recorded before advancing",
  );
  assert(s.quarterIndex === qualifyAt + 1, "quarter still advances after qualification");
}

{
  let s = createInitialState();
  while (s.progress < 100) {
    if (s.pendingEvent) s = clearEvents(s);
    else if (s.ap === 0) s = hotFireClear(s);
    else s = playSimplify(s);
  }
  assert(s.progress === 100, "Simplify-only path can fill progress");
  assert(s.thrust < 30, "Simplify-only path leaves Thrust gate unmet");
  const eraBefore = s.era;
  const motorsBefore = s.motorsBuilt;
  s = hotFireClear(s);
  assert(s.era === eraBefore, "progress 100 with an unmet gate does not qualify");
  assert(s.motorsBuilt === motorsBefore, "unmet gate does not increment motorsBuilt");
  assert(s.progress === 100, "unmet gate keeps progress at 100");
}

{
  const start = createInitialState();
  assert(timelineDelta(start) === 16, "Era 1 at Q1 2002 is 16 quarters ahead");
  const onPace = hotFireTimes(start, 16);
  assert(onPace.era === 1, "16 Hot-Fires stay in Era 1 without qualifying");
  assert(timelineDelta(onPace) === 0, "Era 1 at quarter 16 is on pace");
  const behind = hotFire(onPace);
  assert(timelineDelta(behind) === -1, "Era 1 at quarter 17 is 1 quarter behind");

  for (const era of ERAS) {
    const fake: MotorWorksState = {
      ...createInitialState(),
      era: era.era,
      quarterIndex: era.benchmarkQuarterIndex,
      deletedParts: [],
      qualificationQuarters: {},
      fiveStep: { ...createInitialState().fiveStep },
    };
    assert(
      timelineDelta(fake) === 0,
      `Era ${era.era} on pace at benchmark ${era.benchmarkQuarterIndex}`,
    );
    const ahead: MotorWorksState = { ...fake, quarterIndex: era.benchmarkQuarterIndex - 3 };
    assert(timelineDelta(ahead) === 3, `Era ${era.era} ahead by 3`);
    const late: MotorWorksState = { ...fake, quarterIndex: era.benchmarkQuarterIndex + 4 };
    assert(timelineDelta(late) === -4, `Era ${era.era} behind by 4`);
  }
}

{
  const start = createInitialState();
  const deleted = deletePart(start, 11);
  assert(deleted !== start, "optional deletion is accepted");
  assert(deleted.ap === 1, "optional deletion costs 1 AP");
  assert(deleted.flow === START_FLOW + 6, "optional deletion Flow +6");
  assert(deleted.reliability === START_RELIABILITY - 8, "optional deletion Reliability −8");
  assert(deleted.deletedParts.join(",") === "11", "optional part 11 is deleted");

  const boosted = playResources(deleted);
  assert(
    boosted.progress === 15,
    "build-cost reduction: later progress gain +5 after one deletion",
  );

  let three = createInitialState();
  three = deletePart(three, 11);
  three = hotFireClear(three);
  three = deletePart(three, 13);
  three = deletePart(three, 16);
  assert(three.deletedParts.length === 3, "three optional deletions are allowed");
  const fourth = deletePart(three, 17);
  assert(fourth === three, "4th deletion is rejected");
  assert(fourth.deletedParts.length === 3, "4th deletion leaves the three active deletions");

  const required = deletePart(createInitialState(), 12);
  assert(required.reliability === 0, "required-part deletion sets Reliability 0");
  assert(required.rud === true, "required-part deletion forces RUD");
  assert(required.deletedParts.join(",") === "12", "required turbopump is deleted");
  assert(canHotFire(required) === false, "Hot-Fire is blocked while rud is true");
  const blocked = hotFire(required);
  assert(blocked === required, "blocked Hot-Fire leaves state unchanged");
}

{
  let s = createInitialState();
  s = deletePart(s, 11);
  s = deletePart(s, 13);
  assert(s.reliability === 64, "two optional deletions drop Reliability to 64");
  s = hotFireClear(s);
  s = deletePart(s, 16);
  assert(s.reliability === 56, "third deletion this era is still above the RUD line");
  const fragile: MotorWorksState = {
    ...createInitialState(),
    reliability: 39,
    progress: 40,
    deletedParts: [],
    qualificationQuarters: {},
    fiveStep: { ...createInitialState().fiveStep },
  };
  const rud = hotFire(fragile);
  assert(rud.rud === true, "Hot-Fire RUDs when Reliability < 40");
  assert(rud.reliability === 29, "RUD Reliability −10");
  assert(rud.progress === 25, "RUD era build progress −15");
  assert(rud.quarterIndex === 1, "RUD still advances the quarter");
  assert(rud.ap === 2, "RUD quarter still resets AP");
  assert(rud.budget === START_BUDGET + INCOME_PER_QUARTER, "RUD quarter still pays income");

  const restored = restorePart(rud);
  assert(restored.rud === false, "Restore Part clears rud");
  assert(restored.reliability === 44, "Restore Part Reliability +15");

  const requiredRud = deletePart(createInitialState(), 10);
  const restoredRequired = restorePart(requiredRud);
  assert(restoredRequired.deletedParts.length === 0, "Restore Part puts back the last deleted part");
  assert(restoredRequired.rud === false, "Restore Part after required deletion clears rud");
  assert(restoredRequired.reliability === 15, "Restore Part after Reliability 0 adds +15");

  const marginRud: MotorWorksState = {
    ...createInitialState(),
    rud: true,
    reliability: 20,
    deletedParts: [],
    qualificationQuarters: {},
    fiveStep: { ...createInitialState().fiveStep },
  };
  const rebuilt = restorePart(marginRud);
  assert(rebuilt.rud === false, "Restore Part with no deleted part still clears rud");
  assert(rebuilt.reliability === 35, "Restore Part with no deleted part rebuilds margin +15");
}

{
  const wasteStart = createInitialState();
  const waste = playAutomate(wasteStart);
  assert(waste.ap === 1, "Locked-In Waste still spends 1 AP");
  assert(waste.budget === START_BUDGET - 12, "Locked-In Waste still spends 12 Budget");
  assert(waste.flow === START_FLOW - 6, "Automate with 0 deletions gives Flow −6");
  assert(waste.progress === 0, "Automate with 0 deletions gives +0 progress");
  assert(waste.fiveStep.lockedInWaste === 1, "Locked-In Waste is tallied");

  const ready = deletePart(createInitialState(), 11);
  const automated = playAutomate(ready);
  assert(automated.flow === ready.flow + 12, "Automate with ≥1 deletion gives Flow +12");
  assert(
    automated.progress === 20,
    "Automate with ≥1 deletion gives +15 progress plus the +5 deletion bonus",
  );
}

{
  let s = createInitialState();
  let guard = 0;
  while (s.phase !== "victory" && guard < 400) {
    guard++;
    if (s.pendingEvent) {
      s = clearEvents(s);
      continue;
    }
    if (s.rud) {
      s = restorePart(s);
      continue;
    }
    const gate = eraBenchmark(s.era);
    if (s.ap > 0) {
      if (s.reliability < Math.max(40, gate.reliabilityMin)) {
        s = playQuestion(s);
        continue;
      }
      if (s.thrust < gate.thrustMin && s.budget >= 10) {
        s = playResources(s);
        continue;
      }
      if (s.flow < gate.flowMin && s.budget >= 8) {
        s = playFactory(s);
        continue;
      }
      if (s.progress < 100) {
        if (s.budget >= 8) s = playFactory(s);
        else if (s.budget >= 10) s = playResources(s);
        else s = playSimplify(s);
        continue;
      }
      if (s.thrust < gate.thrustMin) {
        s = playSimplify(s);
        continue;
      }
      s = playQuestion(s);
      continue;
    }
    s = hotFireClear(s);
  }
  assert(s.phase === "victory", "deterministic full run reaches Era 5 victory");
  assert(s.motorsBuilt === 5, "full run builds 5 motors");
  assert(s.qualificationQuarters[5] != null, "Era 5 qualification quarter is recorded");
  const q = s.qualificationQuarters[5]!;
  assert(victoryDelta(s) === 97 - q, "victory delta is 97 − qualificationQuarterIndex");
  assert(formatQuarter(q).startsWith("Q"), "victory date formats as Qn YYYY");
  assert(s.era === 5, "victory stays on Era 5");
  assert(typeof fiveStepGrade(s) === "string", "victory includes a 5-Step Flow grade");
}

{
  const start = freezeDeep(createInitialState());
  const before = snapshot(start);
  playResources(start);
  playFactory(start);
  playQuestion(start);
  playSimplify(start);
  playAccelerate(start);
  playAutomate(start);
  deletePart(start, 11);
  deletePart(start, 10);
  hotFire(start);
  restorePart({ ...createInitialState(), rud: true });
  assert(snapshot(start) === before, "play/delete/hot-fire do not mutate a frozen input");

  const live = createInitialState();
  const liveBefore = snapshot(live);
  const next = playResources(live);
  assert(snapshot(live) === liveBefore, "successful Resources does not mutate its input");
  assert(next !== live, "successful Resources returns a new state");
  next.budget = 0;
  next.deletedParts.push(11);
  assert(live.budget === START_BUDGET, "mutating the returned state does not change the input");
  assert(live.deletedParts.length === 0, "returned deletedParts is a distinct array");
}

{
  // Keep a couple of unused-path helpers honest.
  assert(playCard(createInitialState(), "question").reliability === 84, "Question Reliability +4");
  const afterSpend = clearEvents(spendQuarterOn(createInitialState(), "simplify"));
  assert(afterSpend.quarterIndex === 1, "spendQuarter helper advances");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works sim tests passed");
