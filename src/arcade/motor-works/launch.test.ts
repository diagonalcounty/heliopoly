/**
 * Motor Works launch altitude and engine medals (#416).
 * Run: npx tsx src/arcade/motor-works/launch.test.ts
 */
import { eraBenchmark, type EraId } from "./sim";
import {
  bestLaunch,
  engineMedal,
  launchAltitudeKm,
  launchLeadQuarters,
  medalCopy,
  medalLabel,
  missionReachLabel,
  fewestPartsCopy,
  missionWallStats,
  nextLaunchLabel,
  recordEngineLaunch,
  visualReach,
} from "./launch";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

const ERAS: EraId[] = [1, 2, 3, 4, 5];

{
  assert(launchLeadQuarters(1, 16) === 0, "Era 1 on the SpaceX date is 0 lead");
  assert(launchLeadQuarters(1, 10) === 6, "Era 1 six quarters early is +6 lead");
  assert(launchLeadQuarters(1, 18) === -2, "Era 1 two quarters late is −2 lead");
  assert(launchLeadQuarters(5, 90) === 7, "Era 5 lead uses the Q2 2026 benchmark");
}

{
  const onPace = launchAltitudeKm(1, 0);
  const ahead = launchAltitudeKm(1, 6);
  const behind = launchAltitudeKm(1, -4);
  assert(ahead > onPace, "more lead raises Era 1 altitude");
  assert(onPace > behind, "falling behind lowers Era 1 altitude");
  assert(behind >= 80, "a late Era 1 qualify still leaves the pad");
  assert(launchAltitudeKm(1, 40) === 420, "Era 1 altitude caps at low orbit");
  assert(launchAltitudeKm(5, 0) > launchAltitudeKm(1, 0), "Raptor 3 flies higher than Merlin 1A");
  assert(launchAltitudeKm(5, 8) > launchAltitudeKm(5, 0), "Era 5 altitude still climbs with lead");
  for (const era of ERAS) {
    const low = launchAltitudeKm(era, -20);
    const high = launchAltitudeKm(era, 20);
    assert(high > low, `Era ${era} altitude rises with lead`);
    assert(visualReach(era, high) > visualReach(era, low), `Era ${era} visual reach follows altitude`);
  }
}

{
  assert(
    missionReachLabel(1, 248, 8) === "Reached orbit",
    "a far-ahead Merlin 1A reaches orbit",
  );
  assert(
    missionReachLabel(1, 120, 0).includes("orbit"),
    "an on-pace Merlin 1A still talks about orbit",
  );
  assert(
    missionReachLabel(2, 256, 4).toLowerCase().includes("booster"),
    "Merlin 1D reach mentions the booster",
  );
  assert(
    missionReachLabel(5, 1600, 8) === "Mars-bound burn",
    "a far-ahead Raptor 3 is Mars-bound",
  );
}

{
  const era1 = eraBenchmark(1);
  assert(
    engineMedal({
      leadQuarters: 6,
      reliability: era1.reliabilityMin + 12,
      reliabilityMin: era1.reliabilityMin,
      kaboomsThisEra: 0,
    }) === "gold",
    "far ahead and clean engineering awards Gold",
  );
  assert(
    engineMedal({
      leadQuarters: 2,
      reliability: era1.reliabilityMin + 12,
      reliabilityMin: era1.reliabilityMin,
      kaboomsThisEra: 0,
    }) === "silver",
    "ahead but not far enough for Gold awards Silver",
  );
  assert(
    engineMedal({
      leadQuarters: 6,
      reliability: era1.reliabilityMin + 12,
      reliabilityMin: era1.reliabilityMin,
      kaboomsThisEra: 1,
    }) === "silver",
    "a Kaboom blocks Gold and still allows Silver when ahead",
  );
  assert(
    engineMedal({
      leadQuarters: -1,
      reliability: era1.reliabilityMin,
      reliabilityMin: era1.reliabilityMin,
      kaboomsThisEra: 0,
    }) === "bronze",
    "qualifying behind SpaceX awards Bronze",
  );
  assert(
    engineMedal({
      leadQuarters: 8,
      reliability: era1.reliabilityMin + 2,
      reliabilityMin: era1.reliabilityMin,
      kaboomsThisEra: 0,
    }) === "silver",
    "thin Reliability margin blocks Gold",
  );
  assert(medalLabel("gold") === "Gold", "Gold label is player-facing");
  assert(
    medalCopy("bronze", 12, 3).includes("Kabooms") &&
      !medalCopy("bronze", 12, 3).includes("finish earlier"),
    "ahead Bronze with Kabooms advises fewer Kabooms",
  );
  assert(
    medalCopy("bronze", -2, 0).includes("finish earlier") &&
      !medalCopy("bronze", -2, 0).includes("Kabooms"),
    "behind Bronze with a clean motor advises finishing earlier",
  );
  assert(
    medalCopy("bronze", -2, 3).includes("finish earlier") &&
      medalCopy("bronze", -2, 3).includes("Kabooms"),
    "behind Bronze with Kabooms mentions both reasons",
  );
}

{
  const gold = recordEngineLaunch({
    era: 1,
    qualificationQuarter: 8,
    reliability: 80,
    kaboomsThisEra: 0,
  });
  assert(gold.motor === "Merlin 1A", "Era 1 launch record names Merlin 1A");
  assert(gold.leadQuarters === 8, "Era 1 record stores lead versus SpaceX");
  assert(gold.medal === "gold", "clean early Merlin 1A is Gold");
  assert(gold.altitudeKm === launchAltitudeKm(1, 8), "record altitude matches the formula");
  assert(nextLaunchLabel(1) === "Next Engine", "eras 1–4 continue with Next Engine");
  assert(nextLaunchLabel(5) === "See Mission Wall", "Era 5 continues to the Mission Wall");

  const late = recordEngineLaunch({
    era: 3,
    qualificationQuarter: 74,
    reliability: 60,
    kaboomsThisEra: 2,
  });
  assert(late.medal === "bronze", "late messy Raptor 1 is Bronze");
  const best = bestLaunch([late, gold]);
  assert(
    best?.altitudeKm === Math.max(gold.altitudeKm, late.altitudeKm),
    "best launch picks the higher altitude",
  );
  const wall = missionWallStats([gold, late], 3, 2);
  assert(wall.fewestPartsDeleted === 3, "Mission Wall keeps the spare-part count");
  assert(
    fewestPartsCopy(5) === "5 extra parts yanked. A lighter motor flies cleaner.",
    "Mission Wall spare-part line says extra parts yanked",
  );
  assert(wall.kabooms === 2, "Mission Wall keeps the Kaboom total");
  assert(wall.bestAltitudeKm === Math.max(gold.altitudeKm, late.altitudeKm), "Mission Wall best altitude is the max");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works launch tests passed");
