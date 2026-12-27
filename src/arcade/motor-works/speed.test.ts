/**
 * Motor Works game speeds (#393).
 * Run: npx tsx src/arcade/motor-works/speed.test.ts
 */
import {
  AP_PER_QUARTER,
  INCOME_PER_QUARTER,
  SAFE_RELIABILITY,
  SPEEDS,
  START_BUDGET,
  createInitialState,
  effectiveProgressGain,
  hotFire,
  playFactory,
  playQuestion,
  playResources,
  playSimplify,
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

function cloneish(state: MotorWorksState): MotorWorksState {
  return {
    ...state,
    deletedParts: [...state.deletedParts],
    qualificationQuarters: { ...state.qualificationQuarters },
    fiveStep: { ...state.fiveStep },
    firedMainEvents: [...state.firedMainEvents],
    firedMarathonEvents: [...state.firedMarathonEvents],
    pendingEvent: state.pendingEvent ? { ...state.pendingEvent } : null,
  };
}

{
  assert(SPEEDS.quick.apPerQuarter === 3, "Quick AP per quarter is 3");
  assert(SPEEDS.quick.eraBuildCost === 0.7, "Quick era build cost is 0.7");
  assert(SPEEDS.quick.startBudget === 120, "Quick start Budget is 120");
  assert(SPEEDS.quick.incomePerQuarter === 20, "Quick income is 20");
  assert(SPEEDS.quick.safeReliability === 35, "Quick RUD line is Reliability < 35");

  assert(SPEEDS.standard.apPerQuarter === 2, "Standard AP per quarter is 2");
  assert(SPEEDS.standard.eraBuildCost === 1.0, "Standard era build cost is 1.0");
  assert(SPEEDS.standard.startBudget === 100, "Standard start Budget is 100");
  assert(SPEEDS.standard.incomePerQuarter === 15, "Standard income is 15");
  assert(SPEEDS.standard.safeReliability === 40, "Standard RUD line is Reliability < 40");

  assert(SPEEDS.marathon.apPerQuarter === 2, "Marathon AP per quarter is 2");
  assert(SPEEDS.marathon.eraBuildCost === 1.6, "Marathon era build cost is 1.6");
  assert(SPEEDS.marathon.startBudget === 80, "Marathon start Budget is 80");
  assert(SPEEDS.marathon.incomePerQuarter === 10, "Marathon income is 10");
  assert(SPEEDS.marathon.safeReliability === 50, "Marathon RUD line is Reliability < 50");
}

{
  const standard = createInitialState();
  assert(standard.speed === "standard", "createInitialState defaults to Standard");
  assert(standard.ap === AP_PER_QUARTER, "Standard start AP matches #391");
  assert(standard.budget === START_BUDGET, "Standard start Budget matches #391");

  const explicit = createInitialState("standard");
  assert(explicit.ap === 2, "explicit Standard starts with 2 AP");
  assert(explicit.budget === 100, "explicit Standard starts with Budget 100");

  const quick = createInitialState("quick");
  assert(quick.ap === 3, "Quick starts with 3 AP");
  assert(quick.budget === 120, "Quick starts with Budget 120");

  const marathon = createInitialState("marathon");
  assert(marathon.ap === 2, "Marathon starts with 2 AP");
  assert(marathon.budget === 80, "Marathon starts with Budget 80");
}

{
  assert(effectiveProgressGain(10, 1) === 10, "Standard multiplier leaves gain 10 unchanged");
  assert(effectiveProgressGain(10, 0.7) === 14, "Quick floor(10 / 0.7) = 14");
  assert(effectiveProgressGain(12, 0.7) === 17, "Quick floor(12 / 0.7) = 17");
  assert(effectiveProgressGain(4, 0.7) === 5, "Quick floor(4 / 0.7) = 5");
  assert(effectiveProgressGain(8, 0.7) === 11, "Quick floor(8 / 0.7) = 11");
  assert(effectiveProgressGain(10, 1.6) === 6, "Marathon floor(10 / 1.6) = 6");
  assert(effectiveProgressGain(12, 1.6) === 7, "Marathon floor(12 / 1.6) = 7");
  assert(effectiveProgressGain(4, 1.6) === 2, "Marathon floor(4 / 1.6) = 2");
  assert(effectiveProgressGain(8, 1.6) === 5, "Marathon floor(8 / 1.6) = 5");
  assert(effectiveProgressGain(1, 1.6) === 1, "positive gain floors to a minimum of 1");
  assert(effectiveProgressGain(0, 1.6) === 0, "zero gain stays 0");
}

{
  const quick = playResources(createInitialState("quick"));
  assert(quick.progress === 14, "Quick Resources progress uses floor(10 / 0.7)");
  const marathon = playResources(createInitialState("marathon"));
  assert(marathon.progress === 6, "Marathon Resources progress uses floor(10 / 1.6)");
  const standard = playResources(createInitialState("standard"));
  assert(standard.progress === 10, "Standard Resources progress stays +10");

  const qFactory = playFactory(createInitialState("quick"));
  assert(qFactory.progress === 17, "Quick Factory progress uses floor(12 / 0.7)");
  const mQuestion = playQuestion(createInitialState("marathon"));
  assert(mQuestion.progress === 2, "Marathon Question progress uses floor(4 / 1.6)");
  const qSimplify = playSimplify(createInitialState("quick"));
  assert(qSimplify.progress === 11, "Quick Simplify progress uses floor(8 / 0.7)");
}

{
  const speeds: GameSpeed[] = ["quick", "standard", "marathon"];
  for (const speed of speeds) {
    const start = createInitialState(speed);
    const after = hotFire(start);
    const params = SPEEDS[speed];
    assert(after.ap === params.apPerQuarter, `${speed} Hot-Fire resets AP to ${params.apPerQuarter}`);
    assert(
      after.budget === params.startBudget + params.incomePerQuarter,
      `${speed} Hot-Fire pays income ${params.incomePerQuarter}`,
    );
    assert(after.quarterIndex === 1, `${speed} still advances one quarter`);
  }

  const standardAfter = hotFire(createInitialState("standard"));
  assert(standardAfter.ap === AP_PER_QUARTER, "Standard AP reset matches #391");
  assert(
    standardAfter.budget === START_BUDGET + INCOME_PER_QUARTER,
    "Standard income matches #391",
  );
}

{
  const cases: Array<{ speed: GameSpeed; rel: number; rud: boolean }> = [
    { speed: "quick", rel: 35, rud: false },
    { speed: "quick", rel: 34, rud: true },
    { speed: "standard", rel: 40, rud: false },
    { speed: "standard", rel: 39, rud: true },
    { speed: "marathon", rel: 50, rud: false },
    { speed: "marathon", rel: 49, rud: true },
  ];
  for (const row of cases) {
    const fragile = cloneish({
      ...createInitialState(row.speed),
      reliability: row.rel,
      progress: 10,
    });
    const next = hotFire(fragile);
    assert(
      next.rud === row.rud,
      `${row.speed} Reliability ${row.rel} RUD=${row.rud}`,
    );
  }

  const standardRud = hotFire(
    cloneish({ ...createInitialState("standard"), reliability: 39, progress: 40 }),
  );
  assert(standardRud.rud === true, "Standard still RUDs below 40 like #391");
  assert(SAFE_RELIABILITY === 40, "SAFE_RELIABILITY constant stays 40 for Standard");
}

{
  const deleted = {
    ...createInitialState("quick"),
    deletedParts: [11] as MotorWorksState["deletedParts"],
  };
  const boosted = playResources(deleted);
  assert(
    boosted.progress === 20,
    "deletion bonus applies after the speed multiplier (14 + 5 + Lean Streak 1)",
  );
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works speed tests passed");
