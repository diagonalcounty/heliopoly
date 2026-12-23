/**
 * Journey Enhanced Board (Beta) delta chips + reactions (#374).
 * Pure state-diff extractor: compares two GameState snapshots from the
 * presentation layer and returns signed money/fuel chips plus space reactions
 * (claim stamp, depot drop-in, system monopoly sweep). Reads only; never
 * mutates state, never touches RNG, no engine events.
 */
import type { GameState, Player } from "../core/types";
import { getNode } from "../core/board";
import { walkMovePath } from "../core/path";
import { leaveBurnCost } from "../core/fuel";
import { GUSHER_BONUS } from "../core/isru";
import { MONOLITH_EARTH_BONUS } from "../core/turnClock";
import { SYSTEMS, hasSystemMonopoly, type SystemId } from "../core/systems";
import {
  EARTH_DECADE_BONUS,
  EARTH_LAND_BASE,
  EARTH_PASS_BASE,
  earthVisitPay,
  effectiveBreakFuelCost,
} from "../core/rules";

export type DeltaKind =
  | "earth_land"
  | "earth_pass"
  | "rent_paid"
  | "rent_received"
  | "leave_burn"
  | "break_fuel"
  | "strike"
  | "leak"
  | "elimination";

export interface BoardDeltaChip {
  playerId: string;
  /** Board space the chip is anchored to (departure node for burns). */
  nodeId: string;
  /** Set for fuel / elimination chips, which belong to the rocket. */
  rocketId?: string;
  resource: "money" | "fuel";
  /** Signed. Elimination chips are 0 (label only). */
  amount: number;
  kind: DeltaKind;
  /** "depart" chips fire as the move starts, "arrive" chips once it lands. */
  when: "depart" | "arrive";
}

export type BoardReaction =
  | { kind: "claim"; nodeId: string; ownerId: string }
  | { kind: "depot"; nodeId: string; ownerId: string }
  | {
      kind: "monopoly";
      systemId: SystemId;
      ownerId: string;
      /** Deed nodes in sweep order. */
      nodeIds: string[];
    };

export interface BoardDeltas {
  chips: BoardDeltaChip[];
  reactions: BoardReaction[];
}

const EPS = 1e-9;

function byId(s: GameState): Map<string, Player> {
  return new Map(s.players.map((p) => [p.id, p]));
}

/** Chips + reactions for one before -> after transition. */
export function extractBoardDeltas(
  before: GameState,
  after: GameState,
): BoardDeltas {
  const chips: BoardDeltaChip[] = [];
  const reactions: BoardReaction[] = [];
  if (before === after) return { chips, reactions };
  const bp = byId(before);
  const ap = byId(after);

  const actorB = before.players[before.currentPlayerIndex];
  const moving =
    before.phase === "await_move" &&
    after.phase !== "await_move" &&
    !!actorB &&
    !!before.lastRoll;

  // —— Movement: break fuel, leave burn, Earth pay, leak ——
  if (moving && actorB) {
    const a0 = actorB;
    const a1 = ap.get(a0.id);
    if (a1) {
      const total = before.lastRoll!.total;
      const br = Math.min(before.breakSpaces, total);
      let fuelLeft = a1.fuel - a0.fuel; // negative when burned
      const cost = effectiveBreakFuelCost(a0.freeBreakPending, br);
      if (cost > 0 && -fuelLeft + EPS >= cost) {
        chips.push({
          playerId: a0.id,
          nodeId: a0.position,
          rocketId: a0.id,
          resource: "fuel",
          amount: -cost,
          kind: "break_fuel",
          when: "depart",
        });
        fuelLeft += cost;
      }
      const steps = total - br;
      const left = a1.position !== a0.position;
      if (steps > 0 && !a0.freeLeavePending) {
        const burn = leaveBurnCost(
          getNode(before.board, a0.position),
          steps,
          a0.propellant,
        );
        if (burn > 0 && -fuelLeft + EPS >= burn) {
          chips.push({
            playerId: a0.id,
            nodeId: a0.position,
            rocketId: a0.id,
            resource: "fuel",
            amount: -burn,
            kind: "leave_burn",
            when: "depart",
          });
          fuelLeft += burn;
        }
      }
      if (fuelLeft < -EPS) {
        chips.push({
          playerId: a0.id,
          nodeId: a1.position,
          rocketId: a0.id,
          resource: "fuel",
          amount: fuelLeft,
          kind: "leak",
          when: "arrive",
        });
      }

      // Earth pay: passes on intermediate stops, land when resting on Earth.
      if (left && steps > 0) {
        const path = walkMovePath(before.board, a0.position, steps, a0.moveDirection);
        const passes = path.stops.slice(0, -1).filter((id) => id === "earth").length;
        const lands = path.endId === "earth" && a1.position === "earth";
        const monolith = a0.monolithEarthPending && !a1.monolithEarthPending;
        const decade =
          a1.circuitsCompleted > a0.circuitsCompleted &&
          a1.circuitsCompleted % 10 === 0;
        let monolithPending = monolith;
        const passAmt = earthVisitPay(EARTH_PASS_BASE, a0.circuitsCompleted);
        for (let i = 0; i < passes; i++) {
          let amount = passAmt;
          if (monolithPending) {
            amount += MONOLITH_EARTH_BONUS;
            monolithPending = false;
          }
          chips.push({
            playerId: a0.id,
            nodeId: "earth",
            resource: "money",
            amount,
            kind: "earth_pass",
            when: "arrive",
          });
        }
        if (lands) {
          let amount = earthVisitPay(EARTH_LAND_BASE, a0.circuitsCompleted);
          if (monolithPending) amount += MONOLITH_EARTH_BONUS;
          if (decade) amount += EARTH_DECADE_BONUS;
          chips.push({
            playerId: a0.id,
            nodeId: "earth",
            resource: "money",
            amount,
            kind: "earth_land",
            when: "arrive",
          });
        }
      }
    }
  }

  // —— Rent (landing, failed leave, duel knockback) ——
  if (before.phase === "await_move" || before.phase === "await_duel") {
    for (const owner of after.players) {
      const o0 = bp.get(owner.id);
      if (!o0) continue;
      const gain = owner.cash - o0.cash;
      if (gain <= 0) continue;
      // Payers standing on a space this owner held before the transition.
      const payers = after.players.filter((p) => {
        const p0 = bp.get(p.id);
        return (
          !!p0 &&
          p.id !== owner.id &&
          before.owners[p.position] === owner.id &&
          after.owners[p.position] === owner.id &&
          (p.cash < p0.cash || p.eliminated)
        );
      });
      const payer =
        payers.find((p) => p.id === actorB?.id) ?? payers[0];
      if (!payer) continue;
      chips.push({
        playerId: payer.id,
        nodeId: payer.position,
        resource: "money",
        amount: -gain,
        kind: "rent_paid",
        when: "arrive",
      });
      chips.push({
        playerId: owner.id,
        nodeId: payer.position,
        resource: "money",
        amount: gain,
        kind: "rent_received",
        when: "arrive",
      });
    }
  }

  // —— Resource strike (depot on a top ISRU body pays once) ——
  for (const nodeId of Object.keys(after.gusherPaid)) {
    if (!after.gusherPaid[nodeId] || before.gusherPaid[nodeId]) continue;
    const ownerId = after.owners[nodeId];
    if (!ownerId) continue;
    const bonus =
      after.config.startingCash > 0
        ? Math.floor(after.config.startingCash * 0.5)
        : GUSHER_BONUS;
    chips.push({
      playerId: ownerId,
      nodeId,
      rocketId: ownerId,
      resource: "money",
      amount: bonus,
      kind: "strike",
      when: "arrive",
    });
  }

  // —— Elimination ——
  for (const p of after.players) {
    const p0 = bp.get(p.id);
    if (p0 && p.eliminated && !p0.eliminated) {
      chips.push({
        playerId: p.id,
        nodeId: p.position,
        rocketId: p.id,
        resource: "money",
        amount: 0,
        kind: "elimination",
        when: "arrive",
      });
    }
  }

  // —— Reactions ——
  for (const nodeId of Object.keys(after.owners)) {
    if (!before.owners[nodeId]) {
      reactions.push({ kind: "claim", nodeId, ownerId: after.owners[nodeId]! });
    }
  }
  for (const nodeId of Object.keys(after.stations)) {
    if (after.stations[nodeId] && !before.stations[nodeId]) {
      const ownerId = after.owners[nodeId];
      if (ownerId) reactions.push({ kind: "depot", nodeId, ownerId });
    }
  }
  for (const sys of Object.values(SYSTEMS)) {
    const ownerId = after.owners[sys.deedIds[0]!];
    if (!ownerId) continue;
    if (
      hasSystemMonopoly(after.owners, ownerId, sys.id) &&
      !hasSystemMonopoly(before.owners, ownerId, sys.id)
    ) {
      reactions.push({
        kind: "monopoly",
        systemId: sys.id,
        ownerId,
        nodeIds: [...sys.deedIds],
      });
    }
  }
  return { chips, reactions };
}

/** Chip label: always signed (color is never the only cue). */
export function chipText(c: BoardDeltaChip, fmtMoney: (n: number) => string): string {
  if (c.kind === "elimination") return "OUT";
  const sign = c.amount < 0 ? "\u2212" : "+";
  const mag = Math.abs(c.amount);
  if (c.resource === "money") return `${sign}${fmtMoney(mag)}`;
  const n = Number.isInteger(mag) ? String(mag) : mag.toFixed(1);
  return `${sign}${n} fuel`;
}
