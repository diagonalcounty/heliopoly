/**
 * Journey Enhanced Board delta chips + reactions (#374).
 * Run: npx tsx src/journey/boardDeltas.test.ts
 */
import {
  applyAction,
  createGame,
  getNode,
  heuristicAI,
  leaveBurnCost,
  resolveDuelAiFully,
  type GameState,
} from "../core";
import {
  chipText,
  extractBoardDeltas,
  type BoardDeltaChip,
  type DeltaKind,
} from "./boardDeltas";
import { stepBackAlong } from "../core/path";

function ok(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function game(seed = 7): GameState {
  const s = createGame({ playerCount: 2, humanSeat: false, seed, shuffleSeats: false });
  s.currentPlayerIndex = 0;
  return s;
}

/** Roll 'total' is set by hand so the move is deterministic. */
function readyToMove(s: GameState, at: string, total: number, br = 0): GameState {
  const c = structuredClone(s);
  c.players[0]!.position = at;
  c.lastRoll = { d1: 1, d2: total - 1, total, doubles: false };
  c.breakSpaces = br;
  c.phase = "await_move";
  return c;
}

function only(chips: BoardDeltaChip[], kind: DeltaKind): BoardDeltaChip {
  const m = chips.filter((c) => c.kind === kind);
  ok(m.length === 1, `expected exactly one ${kind}, got ${m.length}: ${JSON.stringify(chips)}`);
  return m[0]!;
}

const fmt = (n: number) => `\u234D${n}`;

// —— identical snapshots → nothing
{
  const s = game();
  const r = extractBoardDeltas(s, s);
  ok(r.chips.length === 0 && r.reactions.length === 0, "same ref");
  const r2 = extractBoardDeltas(s, structuredClone(s));
  ok(r2.chips.length === 0 && r2.reactions.length === 0, "identical clone");
}

// —— extractor never mutates its inputs
{
  const b = readyToMove(game(), "earth", 4);
  const a = applyAction(b, { type: "move" });
  const bj = JSON.stringify(b);
  const aj = JSON.stringify(a);
  extractBoardDeltas(b, a);
  ok(JSON.stringify(b) === bj && JSON.stringify(a) === aj, "no mutation");
}

// —— leave burn (Earth, g>0) + rent paid / received on Mercury (4 steps)
{
  const b = readyToMove(game(), "earth", 4);
  b.owners["mercury"] = "p1";
  b.players[1]!.properties.push("mercury");
  const a = applyAction(b, { type: "move" });
  ok(a.players[0]!.position === "mercury", "landed mercury");
  const { chips } = extractBoardDeltas(b, a);
  const burn = only(chips, "leave_burn");
  ok(burn.playerId === "p0" && burn.resource === "fuel" && burn.when === "depart", "burn meta");
  ok(burn.nodeId === "earth" && burn.rocketId === "p0", "burn anchor");
  const fuelSum0 = chips
    .filter((c) => c.resource === "fuel")
    .reduce((t, c) => t + c.amount, 0);
  ok(fuelSum0 === a.players[0]!.fuel - b.players[0]!.fuel, `fuel chips ${fuelSum0}`);
  ok(burn.amount < 0 && burn.amount >= fuelSum0, `burn amount ${burn.amount}`);
  const paid = only(chips, "rent_paid");
  ok(paid.playerId === "p0" && paid.nodeId === "mercury" && paid.resource === "money", "paid meta");
  ok(paid.amount === -120, `paid ${paid.amount}`);
  const got = only(chips, "rent_received");
  ok(got.playerId === "p1" && got.nodeId === "mercury" && got.amount === 120, "received");
  ok(chipText(paid, fmt) === "\u2212\u234D120", chipText(paid, fmt));
  ok(chipText(got, fmt) === "+\u234D120", chipText(got, fmt));
  ok(chipText(burn, fmt) === `\u2212${-burn.amount} fuel`, chipText(burn, fmt));
}

// —— Earth landing (+400 + rotation bonus)
{
  const b = readyToMove(game(), "t_se", 1);
  b.players[0]!.circuitActive = true;
  b.players[0]!.circuitsCompleted = 3;
  const a = applyAction(b, { type: "move" });
  ok(a.players[0]!.position === "earth", "landed earth");
  const { chips } = extractBoardDeltas(b, a);
  const land = only(chips, "earth_land");
  ok(land.amount === 430 && land.nodeId === "earth" && land.resource === "money", `land ${land.amount}`);
  ok(land.playerId === "p0" && land.when === "arrive", "land meta");
  ok(a.players[0]!.cash - b.players[0]!.cash === 430, "matches real delta");
}

// —— passing Earth (+200), not landing
{
  const b = readyToMove(game(), "tethys", 3); // t_se, earth(pass), t_ev
  const a = applyAction(b, { type: "move" });
  ok(a.players[0]!.position === "t_ev", `pos ${a.players[0]!.position}`);
  const { chips } = extractBoardDeltas(b, a);
  const pass = only(chips, "earth_pass");
  ok(pass.amount === 200 && pass.nodeId === "earth", `pass ${pass.amount}`);
  ok(!chips.some((c) => c.kind === "earth_land"), "no land chip");
  ok(a.players[0]!.cash - b.players[0]!.cash === 200, "matches real delta");
}

// —— break fuel + leave burn: one transition, one chip per change
{
  const b = readyToMove(game(), "earth", 6, 2); // break 2 → 1 fuel, move 4
  const a = applyAction(b, { type: "move" });
  const { chips } = extractBoardDeltas(b, a);
  const brk = only(chips, "break_fuel");
  ok(brk.amount === -1 && brk.resource === "fuel" && brk.nodeId === "earth", "break chip");
  ok(brk.rocketId === "p0" && brk.when === "depart", "break meta");
  const burn = only(chips, "leave_burn");
  const fuelSum = chips
    .filter((c) => c.playerId === "p0" && c.resource === "fuel")
    .reduce((t, c) => t + c.amount, 0);
  ok(Math.abs(fuelSum - (a.players[0]!.fuel - b.players[0]!.fuel)) < 1e-9, "fuel sums to delta");
  ok(burn.amount < 0, "burn negative");
}

// —— H2 leak (residual fuel loss at the landing node)
{
  const b = readyToMove(game(), "earth", 4);
  const burn = leaveBurnCost(getNode(b.board, "earth"), 4, b.players[0]!.propellant);
  const a2 = structuredClone(b);
  a2.phase = "await_post_land";
  a2.players[0]!.position = "mercury";
  a2.players[0]!.fuel = b.players[0]!.fuel - burn - 5; // burn + synthetic leak
  a2.players[0]!.skipTurns += 1;
  const { chips } = extractBoardDeltas(b, a2);
  const leak = only(chips, "leak");
  ok(leak.amount === -5 && leak.resource === "fuel", `leak ${leak.amount}`);
  ok(leak.nodeId === a2.players[0]!.position && leak.rocketId === "p0", "leak anchor");
  ok(leak.when === "arrive", "leak after landing");
  only(chips, "leave_burn");
}

// —— resource strike (+half starting cash) when a depot lands on a gusher body
{
  const s = game();
  const prop = s.players[0]!.propellant;
  const body = prop === "hydrogen" ? "ganymede" : "titan";
  const b = structuredClone(s);
  b.players[0]!.position = body;
  b.owners[body] = "p0";
  b.players[0]!.properties.push(body);
  b.players[0]!.stationsInHand = 2;
  b.phase = "await_post_land";
  const a = applyAction(b, { type: "place_station" });
  if (a.gusherPaid[body]) {
    const { chips, reactions } = extractBoardDeltas(b, a);
    const strike = only(chips, "strike");
    ok(strike.amount === 750 && strike.nodeId === body && strike.playerId === "p0", "strike");
    ok(reactions.some((r) => r.kind === "depot" && r.nodeId === body), "depot reaction");
  } else {
    // Synthetic fallback so the strike path is always exercised.
    const a2 = structuredClone(b);
    a2.gusherPaid[body] = true;
    a2.stations[body] = true;
    a2.players[0]!.cash += 750;
    const { chips } = extractBoardDeltas(b, a2);
    const strike = only(chips, "strike");
    ok(strike.amount === 750 && strike.nodeId === body, "strike synth");
  }
}

// —— elimination (rent bankruptcy)
{
  const b = readyToMove(game(), "earth", 4);
  b.owners["mercury"] = "p1";
  b.players[1]!.properties.push("mercury");
  b.players[0]!.cash = 20;
  const a = applyAction(b, { type: "move" });
  ok(a.players[0]!.eliminated, "p0 out");
  const { chips } = extractBoardDeltas(b, a);
  const out = only(chips, "elimination");
  ok(out.playerId === "p0" && out.rocketId === "p0" && out.amount === 0, "out chip");
  ok(chipText(out, fmt) === "OUT", "out text");
  const paid = only(chips, "rent_paid");
  ok(paid.amount === -20, `paid all cash ${paid.amount}`);
  ok(only(chips, "rent_received").amount === 20, "owner got it");
}

// —— reactions: claim, depot, monopoly
{
  const b = game();
  b.players[0]!.position = "mercury";
  b.phase = "await_post_land";
  const a = applyAction(b, { type: "buy" });
  const { chips, reactions } = extractBoardDeltas(b, a);
  ok(a.owners["mercury"] === "p0", "bought");
  ok(reactions.some((r) => r.kind === "claim" && r.nodeId === "mercury" && r.ownerId === "p0"), "claim");
  ok(reactions.some((r) => r.kind === "monopoly" && r.systemId === "mercury"), "single-body system monopoly");
  ok(chips.length === 0, "buy price is not a listed chip");

  // Mars system: own all but the last deed, then buy it.
  const m = game();
  for (const id of ["elon", "mars", "phobos"]) {
    m.owners[id] = "p0";
    m.players[0]!.properties.push(id);
  }
  m.players[0]!.position = "deimos";
  m.phase = "await_post_land";
  const m2 = applyAction(m, { type: "buy" });
  const r = extractBoardDeltas(m, m2).reactions;
  const mono = r.find((x) => x.kind === "monopoly");
  ok(mono && mono.kind === "monopoly" && mono.systemId === "mars", "mars monopoly");
  ok(mono && mono.kind === "monopoly" && mono.nodeIds.join() === "elon,mars,phobos,deimos", "sweep order");
  // Already-held monopoly does not re-fire.
  ok(extractBoardDeltas(m2, m2).reactions.length === 0, "no repeat");
  // Not complete → no monopoly
  const n = game();
  n.players[0]!.position = "mars";
  n.phase = "await_post_land";
  const n2 = applyAction(n, { type: "buy" });
  ok(!extractBoardDeltas(n, n2).reactions.some((x) => x.kind === "monopoly"), "partial set");
}

// —— invariant fuzz: chips account for every fuel/cash change on a move
{
  let moves = 0;
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    let s = createGame({ playerCount: 4, humanSeat: false, seed, shuffleSeats: false });
    for (let i = 0; i < 700 && s.phase !== "game_over"; i++) {
      const pre = resolveDuelAiFully(s);
      if (pre.phase === "game_over") break;
      const action = heuristicAI(pre);
      const next = applyAction(pre, action);
      const { chips } = extractBoardDeltas(pre, next);
      for (const c of chips) kinds.add(c.kind);
      if (action.type === "move" && pre.phase === "await_move") {
        moves++;
        for (const p of pre.players) {
          const q = next.players.find((x) => x.id === p.id)!;
          const fuel = chips
            .filter((c) => c.playerId === p.id && c.resource === "fuel")
            .reduce((t, c) => t + c.amount, 0);
          if (p.id === pre.players[pre.currentPlayerIndex]!.id) {
            ok(Math.abs(fuel - (q.fuel - p.fuel)) < 1e-9, `seed ${seed} fuel ${fuel} vs ${q.fuel - p.fuel}`);
          }
        }
      }
      s = next;
    }
  }
  ok(moves > 100, "fuzz made moves");
  ok(kinds.has("leave_burn") && kinds.has("earth_land") && kinds.has("rent_paid"), `fuzz kinds ${[...kinds]}`);
}

// —— human duel step: before -> (duel_roll + resolveDuelAiFully) emits knockback rent both ways
{
  let found = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = createGame({ playerCount: 3, humanSeat: false, seed, shuffleSeats: false });
    const D = "mars";
    const B = stepBackAlong(s.board, D)!;
    s.players[0]!.position = D;
    s.players[1]!.position = D;
    s.players[2]!.position = "earth";
    s.owners[B] = s.players[2]!.id; // rent on the knockback space goes to p2
    s.currentPlayerIndex = 0;
    s.phase = "await_duel";
    s.pendingDuel = {
      nodeId: D,
      challengerId: "p0",
      defenderId: "p1",
      challengerStance: "low",
      defenderStance: "low",
      challengerRoll: null,
      defenderRoll: null,
    };
    const done = resolveDuelAiFully(applyAction(s, { type: "duel_roll" }));
    const { chips } = extractBoardDeltas(s, done);
    const paid = chips.filter((c) => c.kind === "rent_paid");
    const got = chips.filter((c) => c.kind === "rent_received");
    if (!paid.length) continue; // that seed had no knockback rent
    found++;
    ok(paid.length === 1 && got.length === 1, "one paid + one received chip (no double emit)");
    ok(paid[0]!.nodeId === B && got[0]!.nodeId === B, "rent chips on the knockback space");
    ok(paid[0]!.amount < 0 && got[0]!.amount === -paid[0]!.amount, "rent amounts mirror");
    ok(got[0]!.playerId === "p2", "owner receives");
  }
  ok(found > 0, "duel knockback rent case verified");
}

console.log("boardDeltas tests passed");
