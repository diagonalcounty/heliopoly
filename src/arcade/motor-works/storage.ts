/**
 * Motor Works personal-best persistence (#393).
 * localStorage key heliopoly.motorWorks.best.v1. Safe fallback on any failure.
 */
import {
  ERA5_BENCHMARK_QUARTER,
  type EraId,
  type GameSpeed,
  type MotorWorksState,
} from "./sim";

export const BEST_STORAGE_KEY = "heliopoly.motorWorks.best.v1";
export const ASSEMBLY_STORAGE_KEY = "heliopoly.motorWorks.assembly.v1";

export const GAME_SPEEDS: readonly GameSpeed[] = ["quick", "standard", "marathon"];

export type EraBestTuple = [
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
];

export interface SpeedBestRecord {
  bestQuarterIndex: number;
  bestDeltaQuarters: number;
  completedAt: string;
  bestEraQuarterIndex: EraBestTuple;
  fewestParts: number | null;
}

export type PersonalBestMap = Partial<Record<GameSpeed, SpeedBestRecord>>;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isGameSpeed(value: string): value is GameSpeed {
  return value === "quick" || value === "standard" || value === "marathon";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseEraBests(value: unknown): EraBestTuple | null {
  if (!Array.isArray(value) || value.length !== 5) return null;
  const out: EraBestTuple = [null, null, null, null, null];
  for (let i = 0; i < 5; i++) {
    const entry = value[i];
    if (entry == null) {
      out[i] = null;
      continue;
    }
    if (!isFiniteNumber(entry)) return null;
    out[i] = entry;
  }
  return out;
}

export function parseSpeedRecord(value: unknown): SpeedBestRecord | null {
  if (!value || typeof value !== "object") return null;
  const rec = value as Record<string, unknown>;
  if (!isFiniteNumber(rec.bestQuarterIndex)) return null;
  if (!isFiniteNumber(rec.bestDeltaQuarters)) return null;
  if (typeof rec.completedAt !== "string" || rec.completedAt.length === 0) {
    return null;
  }
  const eras = parseEraBests(rec.bestEraQuarterIndex);
  if (!eras) return null;
  let fewestParts: number | null = null;
  if (rec.fewestParts == null) {
    fewestParts = null;
  } else if (isFiniteNumber(rec.fewestParts) && rec.fewestParts >= 0) {
    fewestParts = rec.fewestParts;
  } else {
    return null;
  }
  return {
    bestQuarterIndex: rec.bestQuarterIndex,
    bestDeltaQuarters: rec.bestDeltaQuarters,
    completedAt: rec.completedAt,
    bestEraQuarterIndex: eras,
    fewestParts,
  };
}

export function parsePersonalBestMap(raw: unknown): PersonalBestMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: PersonalBestMap = {};
  for (const speed of GAME_SPEEDS) {
    const parsed = parseSpeedRecord(src[speed]);
    if (parsed) out[speed] = parsed;
  }
  return out;
}

export function resolveStore(
  store?: KeyValueStore | null,
): KeyValueStore | null {
  if (store === null) return null;
  if (store) return store;
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    return ls;
  } catch {
    return null;
  }
}

export function readPersonalBests(
  store?: KeyValueStore | null,
): PersonalBestMap {
  const kv = resolveStore(store);
  if (!kv) return {};
  try {
    const raw = kv.getItem(BEST_STORAGE_KEY);
    if (raw == null || raw === "") return {};
    return parsePersonalBestMap(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function readSpeedBest(
  speed: GameSpeed,
  store?: KeyValueStore | null,
): SpeedBestRecord | null {
  return readPersonalBests(store)[speed] ?? null;
}

function emptyEraBests(): EraBestTuple {
  return [null, null, null, null, null];
}

export function eraBestsFromState(state: MotorWorksState): EraBestTuple {
  const out = emptyEraBests();
  for (const era of [1, 2, 3, 4, 5] as EraId[]) {
    const q = state.qualificationQuarters[era];
    out[era - 1] = q == null ? null : q;
  }
  return out;
}

function betterEra(prev: number | null, next: number | null): number | null {
  if (next == null) return prev;
  if (prev == null) return next;
  return Math.min(prev, next);
}

export function mergeSpeedRecord(
  previous: SpeedBestRecord | null,
  incoming: SpeedBestRecord,
): SpeedBestRecord {
  if (!previous) return incoming;
  const eras = emptyEraBests();
  for (let i = 0; i < 5; i++) {
    eras[i] = betterEra(
      previous.bestEraQuarterIndex[i] ?? null,
      incoming.bestEraQuarterIndex[i] ?? null,
    );
  }
  const fewestParts = betterFewest(previous.fewestParts, incoming.fewestParts);
  if (incoming.bestQuarterIndex < previous.bestQuarterIndex) {
    return {
      bestQuarterIndex: incoming.bestQuarterIndex,
      bestDeltaQuarters: incoming.bestDeltaQuarters,
      completedAt: incoming.completedAt,
      bestEraQuarterIndex: eras,
      fewestParts,
    };
  }
  return {
    ...previous,
    bestEraQuarterIndex: eras,
    fewestParts,
  };
}

function betterFewest(
  prev: number | null | undefined,
  next: number | null | undefined,
): number | null {
  if (next == null) return prev ?? null;
  if (prev == null) return next;
  return Math.min(prev, next);
}

export function recordFromVictory(
  state: MotorWorksState,
  completedAt: string,
): SpeedBestRecord | null {
  const q = state.qualificationQuarters[5];
  if (q == null) return null;
  return {
    bestQuarterIndex: q,
    bestDeltaQuarters: ERA5_BENCHMARK_QUARTER - q,
    completedAt,
    bestEraQuarterIndex: eraBestsFromState(state),
    fewestParts: state.fewestParts ?? null,
  };
}

function writeMap(map: PersonalBestMap, store?: KeyValueStore | null): void {
  const kv = resolveStore(store);
  if (!kv) return;
  try {
    kv.setItem(BEST_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* quota / private mode / blocked */
  }
}

/** Missing, invalid, or unavailable storage means the assembly intro is not done. */
export function readAssemblyDone(store?: KeyValueStore | null): boolean {
  const kv = resolveStore(store);
  if (!kv) return false;
  try {
    return kv.getItem(ASSEMBLY_STORAGE_KEY) === "done";
  } catch {
    return false;
  }
}

export function writeAssemblyDone(store?: KeyValueStore | null): void {
  const kv = resolveStore(store);
  if (!kv) return;
  try {
    kv.setItem(ASSEMBLY_STORAGE_KEY, "done");
  } catch {
    /* quota / private mode / blocked */
  }
}

/** Merge a finished run into storage. Worse overall finishes still update era bests. */
export function writeFinishedRun(
  state: MotorWorksState,
  completedAt: string = new Date().toISOString(),
  store?: KeyValueStore | null,
): PersonalBestMap {
  const incoming = recordFromVictory(state, completedAt);
  const current = readPersonalBests(store);
  if (!incoming) return current;
  if (!isGameSpeed(state.speed)) return current;
  const merged = mergeSpeedRecord(current[state.speed] ?? null, incoming);
  const next: PersonalBestMap = { ...current, [state.speed]: merged };
  writeMap(next, store);
  return next;
}
