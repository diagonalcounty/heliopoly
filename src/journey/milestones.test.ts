/**
 * Journey milestones + cue mapping (#376).
 * Run: npx tsx src/journey/milestones.test.ts
 */
import {
  CELEBRATE_BASE_MS,
  JOURNEY_CUE_HAPTIC,
  celebrationPlan,
  completedRotation,
  deltaCues,
  flourishPlan,
  gameWon,
} from "./milestones";
import type { BoardDeltas } from "./boardDeltas";
import type { GameState } from "../core/types";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}
const animFor = (m: number) => (ms: number) =>
  m <= 0 || ms <= 0 ? 0 : Math.max(0, Math.round(ms * m));
const st = (over: Record<string, unknown>, circuits = 0) =>
  ({
    phase: "play",
    winnerId: null,
    players: [{ id: "a", circuitsCompleted: circuits }, { id: "b", circuitsCompleted: 0 }],
    ...over,
  }) as unknown as GameState;

// Rotation detection
ok(completedRotation(st({}, 0), st({}, 1))?.playerId === "a", "rotation detected");
ok(completedRotation(st({}, 1), st({}, 1)) === null, "no rotation when unchanged");

// Win
ok(gameWon(st({}), st({ phase: "game_over", winnerId: "a" })) === "a", "win detected");
ok(gameWon(st({ phase: "game_over", winnerId: "a" }), st({ phase: "game_over", winnerId: "a" })) === null, "no repeat");
ok(gameWon(st({}), st({ phase: "game_over", winnerId: null })) === null, "no winner => no celebration");

// Plans: durations via animMs, reduced/instant => static, no particles
{
  const n = celebrationPlan(animFor(1), false, false);
  ok(n.mode === "animated" && n.ms === CELEBRATE_BASE_MS && n.particles > 0, "normal animated");
  ok(celebrationPlan(animFor(0.42), false, false).ms < n.ms, "fast shorter");
  ok(celebrationPlan(animFor(1.65), false, false).ms > n.ms, "slow longer");
  const i = celebrationPlan(animFor(0), false, true);
  ok(i.mode === "static" && i.particles === 0 && i.ms === 0, "instant => static");
  const r = celebrationPlan(animFor(1), true, false);
  ok(r.mode === "static" && r.particles === 0, "reduced => static, no particles");
  ok(flourishPlan(animFor(1), true, false).mode === "static", "flourish reduced static");
  ok(flourishPlan(animFor(1), false, false).mode === "animated", "flourish animated");
}

// Cues: only the human seat, only matching beat
{
  const d: BoardDeltas = {
    chips: [
      { playerId: "h", nodeId: "earth", resource: "money", amount: 400, kind: "earth_land", when: "arrive" },
      { playerId: "x", nodeId: "n", resource: "money", amount: -50, kind: "rent_paid", when: "arrive" },
      { playerId: "h", nodeId: "n", resource: "fuel", amount: -1, kind: "leave_burn", when: "depart" },
    ],
    reactions: [],
  };
  ok(deltaCues(d, "arrive", "h")[0] === "chipGain", "gain cue");
  ok(deltaCues(d, "depart", "h").length === 0, "fuel-only depart silent");
  ok(deltaCues(d, "arrive", null).length === 0, "all-AI table silent");
  ok(deltaCues(d, "arrive", "x")[0] === "chipLoss", "loss cue");
  const m: BoardDeltas = {
    chips: d.chips,
    reactions: [{ kind: "monopoly", systemId: "mars" as never, ownerId: "h", nodeIds: [] }],
  };
  const c = deltaCues(m, "arrive", "h");
  ok(c.length === 1 && c[0] === "monopolySting", "monopoly sting replaces chip cue");
  ok(JOURNEY_CUE_HAPTIC.rotationChime === "claim" && JOURNEY_CUE_HAPTIC.whoosh === undefined, "haptic map");
}

console.log("milestones tests passed");
