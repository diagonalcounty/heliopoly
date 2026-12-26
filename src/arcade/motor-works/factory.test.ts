/**
 * Factory-floor bottleneck selector (#392).
 * Run: npx tsx src/arcade/motor-works/factory.test.ts
 */
import {
  assemblyThroughput,
  bottleneckStation,
  factoryStations,
  type FactoryStationId,
} from "./factory";
import { createInitialState, type MotorWorksState, type PartId } from "./sim";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

function withGauges(
  partial: Partial<Pick<MotorWorksState, "thrust" | "flow" | "reliability">> & {
    deletedParts?: PartId[];
  },
): MotorWorksState {
  const base = createInitialState();
  return {
    ...base,
    ...partial,
    deletedParts: partial.deletedParts ? [...partial.deletedParts] : [],
    qualificationQuarters: {},
    fiveStep: { ...base.fiveStep },
  };
}

function mark(state: MotorWorksState): FactoryStationId {
  return bottleneckStation(state).id;
}

function expectedBottleneck(state: MotorWorksState): FactoryStationId {
  const stations = factoryStations(state);
  let best = stations[0]!;
  for (const station of stations) {
    if (station.throughput < best.throughput) best = station;
  }
  return best.id;
}

{
  const start = createInitialState();
  const stations = factoryStations(start);
  assert(stations.length === 4, "four factory stations");
  assert(
    stations.map((s) => s.name).join(" → ") ===
      "Foundry → 3D Printers → Assembly → Test Stand",
    "stations stay in Foundry → 3D Printers → Assembly → Test Stand order",
  );
  assert(stations[0]!.throughput === start.thrust, "Foundry throughput = Thrust");
  assert(stations[1]!.throughput === start.flow, "3D Printers throughput = Flow");
  assert(
    stations[2]!.throughput === Math.floor((start.thrust + start.flow) / 2),
    "Assembly throughput starts at floor((Thrust + Flow) / 2)",
  );
  assert(stations[3]!.throughput === start.reliability, "Test Stand throughput = Reliability");
  assert(stations.filter((s) => s.bottleneck).length === 1, "exactly one bottleneck");
}

{
  const foundry = withGauges({ thrust: 10, flow: 40, reliability: 80 });
  assert(mark(foundry) === "foundry", "lowest Foundry throughput is the bottleneck");
  assert(factoryStations(foundry)[0]!.bottleneck, "Foundry carries the bottleneck flag");
}

{
  const printers = withGauges({ thrust: 40, flow: 10, reliability: 80 });
  assert(mark(printers) === "printers", "lowest 3D Printers throughput is the bottleneck");
}

{
  // Assembly is the floor-average of Thrust and Flow, so with 0 deletions it
  // cannot sit strictly below both. When Foundry = Printers = Assembly and
  // Test Stand is higher, Assembly is tied for lowest and the earliest
  // station (Foundry) wins. The selector still reports Assembly's number.
  const assemblyTied = withGauges({ thrust: 60, flow: 60, reliability: 80 });
  const stations = factoryStations(assemblyTied);
  assert(stations[2]!.id === "assembly", "third station is Assembly");
  assert(stations[2]!.throughput === 60, "Assembly reports floor((60+60)/2)");
  assert(
    mark(assemblyTied) === "foundry",
    "Assembly tied with Foundry and Printers yields the earliest station",
  );
  assert(
    expectedBottleneck(assemblyTied) === mark(assemblyTied),
    "Assembly-tie bottleneck matches lowest-then-earliest",
  );
}

{
  const testStand = withGauges({ thrust: 80, flow: 80, reliability: 20 });
  assert(mark(testStand) === "test", "lowest Test Stand throughput is the bottleneck");
}

{
  const fourWay = withGauges({ thrust: 40, flow: 40, reliability: 40 });
  assert(mark(fourWay) === "foundry", "four-way tie goes to the earliest station");

  const printersAssembly = withGauges({ thrust: 50, flow: 30, reliability: 80 });
  // Printers 30, Assembly floor(80/2)=40 → Printers.
  assert(mark(printersAssembly) === "printers", "Printers wins a later Assembly value");

  const assemblyEqualsTest = withGauges({ thrust: 90, flow: 50, reliability: 70 });
  // Foundry 90, Printers 50, Assembly 70, Test 70 → Printers.
  assert(mark(assemblyEqualsTest) === "printers", "Printers beats a later Assembly/Test tie");
}

{
  const none = withGauges({ thrust: 40, flow: 20, reliability: 80 });
  assert(assemblyThroughput(none) === 30, "Assembly with 0 deletions is floor((40+20)/2)");

  const one = withGauges({ thrust: 40, flow: 20, reliability: 80, deletedParts: [11] });
  assert(assemblyThroughput(one) === 35, "one deletion adds +5 to Assembly");
  assert(
    factoryStations(one)[2]!.throughput === 35,
    "factoryStations Assembly includes the deletion bonus",
  );

  const three = withGauges({
    thrust: 40,
    flow: 20,
    reliability: 80,
    deletedParts: [11, 13, 16],
  });
  assert(assemblyThroughput(three) === 45, "three deletions add +15 to Assembly");

  const lifted = withGauges({
    thrust: 28,
    flow: 28,
    reliability: 80,
    deletedParts: [11],
  });
  // Foundry 28, Printers 28, Assembly 28+5=33, Test 80 → Foundry (tie with Printers).
  assert(mark(lifted) === "foundry", "deletion bonus can lift Assembly off a three-way tie");
}

{
  const seen = new Set<FactoryStationId>();
  for (const thrust of [0, 12, 25, 40, 70, 100]) {
    for (const flow of [0, 12, 25, 40, 70, 100]) {
      for (const reliability of [0, 20, 40, 80, 100]) {
        for (const deletedParts of [[], [11], [11, 13], [11, 13, 16]] as PartId[][]) {
          const state = withGauges({ thrust, flow, reliability, deletedParts });
          const id = mark(state);
          seen.add(id);
          assert(
            id === expectedBottleneck(state),
            `grid ${thrust}/${flow}/${reliability}/${deletedParts.length} picks ${id}`,
          );
        }
      }
    }
  }
  assert(seen.has("foundry"), "grid includes a Foundry bottleneck");
  assert(seen.has("printers"), "grid includes a 3D Printers bottleneck");
  assert(seen.has("test"), "grid includes a Test Stand bottleneck");
  assert(
    factoryStations(withGauges({ thrust: 60, flow: 60, reliability: 90 }))[2]!.name ===
      "Assembly",
    "Assembly station is always present for bottleneck scans",
  );
}

{
  const live = createInitialState();
  const before = JSON.stringify(live);
  factoryStations(live);
  bottleneckStation(live);
  assemblyThroughput(live);
  assert(JSON.stringify(live) === before, "factory selectors do not mutate state");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works factory tests passed");
