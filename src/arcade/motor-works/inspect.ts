/**
 * Motor Works part inspect popover (#399).
 * Pure copy and blocked-removal reasons. No DOM, no timers.
 * Inspecting a part never spends a Move; deletion stays in sim.ts.
 */
import {
  MAX_DELETIONS_PER_ERA,
  canDeletePart,
  partDef,
  type MotorWorksState,
  type PartId,
} from "./sim";

export const REQUIRED_REMOVE_WARNING =
  "This part is required. Pulling it will Kaboom the motor!";

export const RESTORE_BANNER_COPY =
  "Kaboom! That was a real rocket test. Tap Restore Part and try again.";

export { RUD_BOOM_MS } from "./fx";

export const REMOVE_BLOCKED = {
  noMoves: "0 moves left — tap Hot-Fire",
  maxSpares: "All 3 spare parts removed this era",
  rud: "Restore the part first",
  alreadyRemoved: "That part is already removed",
  pendingEvent: "Pick a factory choice first",
} as const;

export type PartBadge = "SPARE" | "REQUIRED";

export interface PartInspectCopy {
  id: PartId;
  name: string;
  title: string;
  badge: PartBadge;
  role: string;
  warning: string | null;
}

const PART_ROLES: Record<PartId, string> = {
  10: "The injector sprays fuel into the chamber. The motor needs it.",
  11: "A sensor bracket holds sensors. The motor can fly without this spare.",
  12: "The turbopump pushes fuel into the motor. The motor needs it.",
  13: "An extra heat shield is spare protection. The motor can fly without it.",
  14: "The combustion chamber is where the fuel burns. The motor needs it.",
  15: "The nozzle aims the hot gas so the motor can push. The motor needs it.",
  16: "A redundant valve is a backup. The motor can fly without this spare.",
  17: "An extra instrumentation line is a spare sensor wire. The motor can fly without it.",
  18: "The thrust mount holds the motor on the stand. The motor needs it.",
};

function displayName(name: string): string {
  if (!name) return name;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function partRoleSentence(id: PartId): string {
  return PART_ROLES[id];
}

export function partInspectCopy(id: PartId): PartInspectCopy | null {
  const part = partDef(id);
  if (!part) return null;
  const badge: PartBadge = part.optional ? "SPARE" : "REQUIRED";
  return {
    id: part.id,
    name: part.name,
    title: `${part.id} · ${displayName(part.name)}`,
    badge,
    role: PART_ROLES[part.id],
    warning: part.optional ? null : REQUIRED_REMOVE_WARNING,
  };
}

/** Why Remove Part cannot run. Null means the existing deletion rules allow it. */
export function removeBlockedReason(
  state: MotorWorksState,
  partId: PartId,
): string | null {
  if (!partDef(partId)) return REMOVE_BLOCKED.alreadyRemoved;
  if (state.deletedParts.includes(partId)) return REMOVE_BLOCKED.alreadyRemoved;
  if (state.rud) return REMOVE_BLOCKED.rud;
  if (state.pendingEvent) return REMOVE_BLOCKED.pendingEvent;
  if (state.ap < 1) return REMOVE_BLOCKED.noMoves;
  if (state.deletedParts.length >= MAX_DELETIONS_PER_ERA) {
    return REMOVE_BLOCKED.maxSpares;
  }
  if (!canDeletePart(state, partId)) return REMOVE_BLOCKED.noMoves;
  return null;
}

export function canInspectRemove(
  state: MotorWorksState,
  partId: PartId,
): boolean {
  return removeBlockedReason(state, partId) == null;
}

/** Restore spotlight is on for the whole RUD, including Hot-Fire RUDs. */
export function restoreSpotlightOn(state: MotorWorksState): boolean {
  return state.phase === "playing" && state.rud;
}
