/**
 * Motor Works personal-best persistence (#393).
 * Run: npx tsx src/arcade/motor-works/storage.test.ts
 */
import { createInitialState, type MotorWorksState } from "./sim";
import {
  ASSEMBLY_STORAGE_KEY,
  BEST_STORAGE_KEY,
  parsePersonalBestMap,
  readAssemblyDone,
  readPersonalBests,
  readSpeedBest,
  writeAssemblyDone,
  writeFinishedRun,
  type KeyValueStore,
  type PersonalBestMap,
} from "./storage";

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`FAIL  ${msg}`);
  } else {
    console.log(`ok    ${msg}`);
  }
}

function memoryStore(initial?: Record<string, string>): KeyValueStore & {
  data: Record<string, string>;
} {
  const data = { ...(initial ?? {}) };
  return {
    data,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
}

function throwingStore(): KeyValueStore {
  return {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
}

function finished(
  speed: MotorWorksState["speed"],
  quarters: [number, number, number, number, number],
): MotorWorksState {
  return {
    ...createInitialState(speed),
    phase: "victory",
    era: 5,
    motorsBuilt: 5,
    qualificationQuarters: {
      1: quarters[0],
      2: quarters[1],
      3: quarters[2],
      4: quarters[3],
      5: quarters[4],
    },
  };
}

{
  const store = memoryStore();
  assert(
    Object.keys(readPersonalBests(store)).length === 0,
    "empty storage reads as no record",
  );
  const written = writeFinishedRun(
    finished("quick", [14, 40, 63, 74, 88]),
    "2026-12-26T18:00:00.000Z",
    store,
  );
  const quick = written.quick!;
  assert(quick.bestQuarterIndex === 88, "write stores Era 5 quarter index");
  assert(quick.bestDeltaQuarters === 9, "bestDeltaQuarters is 97 − 88");
  assert(quick.completedAt === "2026-12-26T18:00:00.000Z", "write stores completedAt");
  assert(
    quick.bestEraQuarterIndex.join(",") === "14,40,63,74,88",
    "write stores five era qualification quarters",
  );
  const raw = JSON.parse(store.data[BEST_STORAGE_KEY]!) as PersonalBestMap;
  assert(raw.quick?.bestQuarterIndex === 88, "localStorage JSON matches the locked shape");
  const read = readSpeedBest("quick", store);
  assert(read?.bestQuarterIndex === 88, "read returns the written Quick record");
  assert(read?.fewestParts === 9, "write stores Fewest Parts from the finished run");
}

{
  const store = memoryStore({
    [BEST_STORAGE_KEY]: JSON.stringify({
      quick: {
        bestQuarterIndex: 88,
        bestDeltaQuarters: 9,
        completedAt: "2026-12-26T18:00:00.000Z",
        bestEraQuarterIndex: [14, 40, 63, 74, 88],
      },
    }),
  });
  const legacy = readSpeedBest("quick", store);
  assert(legacy?.bestQuarterIndex === 88, "legacy records without Fewest Parts still load");
  assert(legacy?.fewestParts == null, "legacy records leave Fewest Parts empty");
}

{
  const store = memoryStore();
  const leanFinish = {
    ...finished("quick", [14, 40, 63, 74, 88]),
    fewestParts: 6,
  };
  writeFinishedRun(leanFinish, "2026-12-26T18:00:00.000Z", store);
  writeFinishedRun(
    { ...finished("quick", [16, 42, 64, 76, 90]), fewestParts: 8 },
    "2026-12-26T19:00:00.000Z",
    store,
  );
  assert(readSpeedBest("quick", store)?.fewestParts === 6, "Fewest Parts keeps the leaner motor");
  writeFinishedRun(
    { ...finished("quick", [12, 38, 60, 72, 84]), fewestParts: 7 },
    "2026-12-26T20:00:00.000Z",
    store,
  );
  const mixed = readSpeedBest("quick", store)!;
  assert(mixed.bestQuarterIndex === 84, "faster finish still updates the speed record");
  assert(mixed.fewestParts === 6, "Fewest Parts stays at the leanest recorded motor");
}

{
  const store = memoryStore();
  writeFinishedRun(finished("quick", [14, 40, 63, 74, 90]), "2026-12-26T18:00:00.000Z", store);
  writeFinishedRun(finished("quick", [12, 41, 60, 70, 84]), "2026-12-26T19:00:00.000Z", store);
  const better = readSpeedBest("quick", store)!;
  assert(better.bestQuarterIndex === 84, "a faster finish replaces the overall record");
  assert(better.bestDeltaQuarters === 13, "replacement recomputes the SpaceX delta");
  assert(better.completedAt === "2026-12-26T19:00:00.000Z", "replacement updates completedAt");
  assert(
    better.bestEraQuarterIndex.join(",") === "12,40,60,70,84",
    "era bests keep the lowest quarter even when mixed across runs",
  );

  writeFinishedRun(finished("quick", [20, 30, 70, 80, 92]), "2026-12-26T20:00:00.000Z", store);
  const worse = readSpeedBest("quick", store)!;
  assert(worse.bestQuarterIndex === 84, "a slower finish does not replace the overall record");
  assert(worse.completedAt === "2026-12-26T19:00:00.000Z", "slower finish keeps the best timestamp");
  assert(
    worse.bestEraQuarterIndex.join(",") === "12,30,60,70,84",
    "a slower overall run can still improve an independent era best",
  );
}

{
  const store = memoryStore();
  writeFinishedRun(finished("quick", [14, 40, 63, 74, 88]), "2026-12-26T18:00:00.000Z", store);
  writeFinishedRun(finished("standard", [16, 46, 70, 80, 97]), "2026-12-26T18:10:00.000Z", store);
  writeFinishedRun(finished("marathon", [18, 50, 72, 84, 99]), "2026-12-26T18:20:00.000Z", store);
  assert(readSpeedBest("quick", store)?.bestQuarterIndex === 88, "Quick record stays isolated");
  assert(readSpeedBest("standard", store)?.bestQuarterIndex === 97, "Standard record stays isolated");
  assert(readSpeedBest("marathon", store)?.bestQuarterIndex === 99, "Marathon record stays isolated");
}

{
  const store = memoryStore({
    [BEST_STORAGE_KEY]: JSON.stringify({
      quick: {
        bestQuarterIndex: 88,
        bestDeltaQuarters: 9,
        completedAt: "2026-12-26T18:00:00.000Z",
        bestEraQuarterIndex: [14, 40, 63, 74, 88],
      },
      standard: { nope: true },
      marathon: {
        bestQuarterIndex: 99,
        bestDeltaQuarters: -2,
        completedAt: "2026-12-26T18:20:00.000Z",
        bestEraQuarterIndex: [18, 50, 72, 84, 99],
      },
    }),
  });
  const map = readPersonalBests(store);
  assert(map.quick?.bestQuarterIndex === 88, "valid Quick entry survives a bad Standard entry");
  assert(map.standard == null, "invalid Standard entry is dropped");
  assert(map.marathon?.bestQuarterIndex === 99, "valid Marathon entry survives a bad Standard entry");
}

{
  assert(Object.keys(readPersonalBests(null)).length === 0, "null store reads as no record");
  assert(
    Object.keys(readPersonalBests(throwingStore())).length === 0,
    "throwing store reads as no record",
  );
  const corrupt = memoryStore({ [BEST_STORAGE_KEY]: "{not json" });
  assert(Object.keys(readPersonalBests(corrupt)).length === 0, "corrupt JSON reads as no record");
  const wrong = memoryStore({ [BEST_STORAGE_KEY]: JSON.stringify(["quick"]) });
  assert(Object.keys(readPersonalBests(wrong)).length === 0, "wrong-shape JSON reads as no record");
  const parsed = parsePersonalBestMap({ quick: { bestQuarterIndex: "88" } });
  assert(parsed.quick == null, "wrong field types drop that speed only");

  let threw = false;
  try {
    writeFinishedRun(
      finished("quick", [14, 40, 63, 74, 88]),
      "2026-12-26T18:00:00.000Z",
      throwingStore(),
    );
  } catch {
    threw = true;
  }
  assert(threw === false, "throwing writes are skipped");
  assert(
    Object.keys(readPersonalBests(throwingStore())).length === 0,
    "throwing store still reads as no record",
  );
  writeFinishedRun(
    finished("quick", [14, 40, 63, 74, 88]),
    "2026-12-26T18:00:00.000Z",
    null,
  );
  assert(true, "unavailable storage write does not throw");
}

{
  const unfinished = createInitialState("quick");
  const store = memoryStore();
  const map = writeFinishedRun(unfinished, "2026-12-26T18:00:00.000Z", store);
  assert(map.quick == null, "an unfinished run does not write a personal best");
}

{
  const store = memoryStore();
  assert(readAssemblyDone(store) === false, "missing assembly key means not done");
  writeAssemblyDone(store);
  assert(store.data[ASSEMBLY_STORAGE_KEY] === "done", "finishing assembly stores done");
  assert(readAssemblyDone(store) === true, "done assembly is remembered");
  const invalid = memoryStore({ [ASSEMBLY_STORAGE_KEY]: "yes" });
  assert(readAssemblyDone(invalid) === false, "invalid assembly value means not done");
  assert(readAssemblyDone(null) === false, "unavailable assembly storage means not done");
  assert(
    readAssemblyDone(throwingStore()) === false,
    "throwing assembly reads mean not done",
  );
  let threw = false;
  try {
    writeAssemblyDone(throwingStore());
    writeAssemblyDone(null);
  } catch {
    threw = true;
  }
  assert(threw === false, "assembly writes stay wrapped in try/catch");
}

if (failed > 0) {
  throw new Error(`${failed} assertion(s) failed`);
}
console.log("\nall motor-works storage tests passed");
