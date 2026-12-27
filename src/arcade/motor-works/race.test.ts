/**
 * Motor Works timeline race and era card copy (#401).
 * Run: npx tsx src/arcade/motor-works/race.test.ts
 */
import {
  createInitialState,
  playCard,
  playResources,
  type ActionCardId,
  type EraId,
  type MotorWorksState,
} from "./sim";
import {
  eraCardCopy,
  personalBestGhostPercent,
  raceCallout,
  racePercent,
  spacexByNow,
  spacexRacePercent,
  timelineRace,
  youRacePercent,
} from "./race";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

function almostEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

const CARD_IDS: ActionCardId[] = [
  "resources",
  "factory",
  "question",
  "simplify",
  "accelerate",
  "automate",
];

const ERA_IDS: EraId[] = [1, 2, 3, 4, 5];

const LOCKED_TITLES: Record<EraId, Record<ActionCardId, string>> = {
  1: {
    resources: "Bring In the Crew",
    factory: "Unjam the Line",
    question: "Do We Need This?",
    simplify: "Cut the Extra Steps",
    accelerate: "Full Throttle",
    automate: "Robots On",
  },
  2: {
    resources: "Bring In Welders",
    factory: "Unjam the Weld Queue",
    question: "Need This Bolt?",
    simplify: "Cut Extra Welds",
    accelerate: "Full Throttle Welding",
    automate: "Robots On Welding",
  },
  3: {
    resources: "Bring In Raptor Crew",
    factory: "Unjam the Pipe Queue",
    question: "Need This Pipe?",
    simplify: "Cut Extra Pipes",
    accelerate: "Full Throttle Piping",
    automate: "Robots On Pipes",
  },
  4: {
    resources: "Bring In Line Crew",
    factory: "Unjam the Print Queue",
    question: "Need This Shield?",
    simplify: "Cut Extra Line Steps",
    accelerate: "Full Throttle Printing",
    automate: "Robots On Printing",
  },
  5: {
    resources: "Bring In Finish Crew",
    factory: "Unjam the Final Queue",
    question: "Need This Cover?",
    simplify: "Cut Extra Body Steps",
    accelerate: "Full Throttle Finishing",
    automate: "Robots On Finishing",
  },
};

{
  assert(racePercent(0) === 0, "quarter 0 sits at 0%");
  assert(almostEqual(racePercent(97), 100), "quarter 97 sits at 100%");
  assert(almostEqual(racePercent(16), (16 / 97) * 100), "Merlin 1A pin uses 16/97");
  assert(almostEqual(racePercent(46), (46 / 97) * 100), "Merlin 1D pin uses 46/97");
  assert(almostEqual(racePercent(70), (70 / 97) * 100), "Raptor 1 pin uses 70/97");
  assert(almostEqual(racePercent(80), (80 / 97) * 100), "Raptor 2 pin uses 80/97");
  assert(racePercent(-4) === 0, "negative quarters clamp to 0");
  assert(almostEqual(racePercent(120), 100), "quarters past 97 clamp to 100");
}

{
  assert(spacexByNow(0) === "No engine yet", "Q1 2002 SpaceX has no engine yet");
  assert(spacexByNow(15) === "No engine yet", "quarter 15 is still before Merlin 1A");
  assert(spacexByNow(16) === "Merlin 1A", "Q1 2006 SpaceX has Merlin 1A");
  assert(spacexByNow(45) === "Merlin 1A", "quarter 45 is still Merlin 1A");
  assert(spacexByNow(46) === "Merlin 1D", "Q3 2013 SpaceX has Merlin 1D");
  assert(spacexByNow(70) === "Raptor 1", "Q3 2019 SpaceX has Raptor 1");
  assert(spacexByNow(80) === "Raptor 2", "Q1 2022 SpaceX has Raptor 2");
  assert(spacexByNow(97) === "Raptor 3", "Q2 2026 SpaceX has Raptor 3");
  assert(spacexByNow(120) === "Raptor 3", "past the last benchmark SpaceX still has Raptor 3");
}

{
  const start = timelineRace(createInitialState());
  assert(start.quarterIndex === 0, "start race is quarter 0");
  assert(start.youPercent === 0, "You marker starts at 0%");
  assert(start.spacexPercent === 0, "SpaceX marker starts at 0% on the historical calendar");
  assert(start.ghostPercent == null, "start has no personal-best ghost");
  assert(start.callout === "Neck and neck", "start callout is Neck and neck");
  assert(start.youMotor === "Merlin 1A", "You start on Merlin 1A");
  assert(start.spacexByNow === "No engine yet", "start label is No engine yet");
  assert(start.pins.length === 5, "race has 5 SpaceX pins");
  assert(start.pins[0]?.quarterIndex === 16, "pin 1 is quarter 16");
  assert(start.pins[1]?.quarterIndex === 46, "pin 2 is quarter 46");
  assert(start.pins[2]?.quarterIndex === 70, "pin 3 is quarter 70");
  assert(start.pins[3]?.quarterIndex === 80, "pin 4 is quarter 80");
  assert(start.pins[4]?.quarterIndex === 97, "pin 5 is quarter 97");
  assert(start.qualifiedMarks.length === 0, "start has no qualified marks");
}

{
  const atMerlin = timelineRace({ ...createInitialState(), quarterIndex: 16 });
  assert(atMerlin.youPercent === 0, "You stay at 0% until engine Build advances");
  assert(almostEqual(atMerlin.spacexPercent, (16 / 97) * 100), "SpaceX at Q1 2006 follows the historical calendar");
  assert(atMerlin.spacexByNow === "Merlin 1A", "Q1 2006 SpaceX by now is Merlin 1A");
  assert(atMerlin.youPercent !== atMerlin.spacexPercent, "You and SpaceX markers move independently");
}

{
  const afterMerlinD = timelineRace({ ...createInitialState(), quarterIndex: 50, era: 2 });
  assert(afterMerlinD.spacexByNow === "Merlin 1D", "a date after Merlin 1D shows Merlin 1D");
  assert(afterMerlinD.youMotor === "Merlin 1D", "You label follows the current era motor");
}

{
  const pastEnd = timelineRace({ ...createInitialState(), quarterIndex: 140, era: 5 });
  assert(almostEqual(pastEnd.youPercent, 80), "You at Era 5 with empty Build sit at 80%");
  assert(almostEqual(pastEnd.spacexPercent, 100), "SpaceX percent clamps past quarter 97");
  assert(pastEnd.spacexByNow === "Raptor 3", "clamped late date still shows Raptor 3");
}

{
  const building = timelineRace({
    ...createInitialState(),
    era: 2,
    progress: 50,
    quarterIndex: 10,
  });
  assert(almostEqual(building.youPercent, 30), "Era 2 at 50% Build puts You at 30%");
  assert(almostEqual(building.spacexPercent, (10 / 97) * 100), "SpaceX still follows quarter 10");
  assert(youRacePercent({ ...createInitialState(), phase: "victory", era: 5, progress: 100 }) === 100, "victory puts You at 100%");
  assert(almostEqual(spacexRacePercent(46), (46 / 97) * 100), "SpaceX Merlin 1D pace uses the historical quarter");
}

{
  const ghost = personalBestGhostPercent(
    { bestQuarterIndex: 12, bestEraQuarterIndex: [2, 4, 6, 8, 12] },
    2,
  );
  assert(ghost != null && ghost > 0, "ghost advances with the personal-best era marks");
  const raced = timelineRace(
    { ...createInitialState("quick"), progress: 80, quarterIndex: 2 },
    { bestQuarterIndex: 12, bestEraQuarterIndex: [8, 16, 24, 32, 40] },
  );
  assert(raced.ghostPercent != null, "race bar receives a personal-best ghost");
  assert(raced.callout === "New Record Pace!", "beating the ghost calls New Record Pace!");
  assert(raceCallout(40, 38, null) === "Neck and neck", "close markers call Neck and neck");
  assert(raceCallout(50, 20, null) === "Pulling ahead", "You ahead calls Pulling ahead");
  assert(raceCallout(10, 30, null) === "SpaceX is catching up", "SpaceX ahead calls SpaceX is catching up");
}

{
  const qualified: MotorWorksState = {
    ...createInitialState(),
    era: 3,
    quarterIndex: 40,
    qualificationQuarters: { 1: 12, 2: 38 },
  };
  const race = timelineRace(qualified);
  assert(race.qualifiedMarks.length === 2, "two qualified eras leave two marks");
  assert(race.qualifiedMarks[0]?.era === 1, "first mark is Era 1");
  assert(race.qualifiedMarks[0]?.quarterIndex === 12, "Era 1 mark uses the recorded quarter");
  assert(almostEqual(race.qualifiedMarks[0]?.percent ?? -1, 20), "Era 1 mark sits at 20% on the engine-progress bar");
  assert(race.qualifiedMarks[1]?.quarterIndex === 38, "Era 2 mark uses the recorded quarter");
  assert(race.youMotor === "Raptor 1", "You are building Raptor 1 after two quals");
  assert(race.spacexByNow === "Merlin 1A", "quarter 40 SpaceX by now is still Merlin 1A");
}

{
  for (const era of ERA_IDS) {
    for (const cardId of CARD_IDS) {
      const copy = eraCardCopy(era, cardId);
      assert(copy.title.length > 0, `Era ${era} ${cardId} title is non-empty`);
      assert(copy.blurb.length > 0, `Era ${era} ${cardId} blurb is non-empty`);
      assert(
        copy.title === LOCKED_TITLES[era][cardId],
        `Era ${era} ${cardId} title is ${LOCKED_TITLES[era][cardId]}`,
      );
    }
  }
}

{
  for (const cardId of CARD_IDS) {
    const era1 = eraCardCopy(1, cardId).title;
    const era3 = eraCardCopy(3, cardId).title;
    assert(era1 !== era3, `Era 1 and Era 3 ${cardId} titles differ`);
  }
}

{
  assert(
    eraCardCopy(1, "resources").blurb === "Spend 10 Budget. Thrust goes up.",
    "Era 1 Bring In the Crew blurb matches #400",
  );
  assert(
    eraCardCopy(1, "factory").blurb === "Spend 8 Budget. Flow goes up.",
    "Era 1 Unjam the Line blurb matches #400",
  );
  assert(
    eraCardCopy(2, "resources").blurb.includes("Thrust goes up"),
    "Era 2 crew blurb still names the thrust effect",
  );
  assert(
    eraCardCopy(3, "factory").blurb.includes("Flow goes up"),
    "Era 3 factory blurb still names the flow effect",
  );
  assert(
    eraCardCopy(4, "question").blurb.includes("Reliability +4"),
    "Era 4 question blurb still names Reliability +4",
  );
  assert(
    eraCardCopy(5, "automate").blurb.includes("Spend 12 Budget"),
    "Era 5 automate blurb still names the 12 Budget cost",
  );
}

{
  const start = createInitialState();
  const hired = playResources(start);
  const viaCard = playCard(start, "resources");
  assert(hired.thrust === start.thrust + 8, "Bring In the Crew still adds 8 Thrust");
  assert(hired.budget === start.budget - 10, "Bring In the Crew still spends 10 Budget");
  assert(viaCard.thrust === hired.thrust, "playCard resources matches playResources");
  assert(viaCard.budget === hired.budget, "playCard resources keeps the same Budget cost");
  const factory = playCard(start, "factory");
  assert(factory.flow === start.flow + 8, "Unjam the Line still adds 8 Flow");
  assert(factory.budget === start.budget - 8, "Unjam the Line still spends 8 Budget");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works race tests passed");
