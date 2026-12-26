/**
 * Honest disabled-state reasons (#397).
 * Pure selectors. Simulation rules stay in sim.ts; this file only explains a blocked tap.
 */
import {
  MAX_DELETIONS_PER_ERA,
  canDeletePart,
  canPlayCard,
  type ActionCardId,
  type MotorWorksState,
  type PartId,
} from "./sim";

export const CARD_BUDGET_COST: Record<ActionCardId, number> = {
  resources: 10,
  factory: 8,
  question: 0,
  simplify: 0,
  accelerate: 6,
  automate: 12,
};

export const STATUS_NO_MOVES = "0 moves left — tap Hot-Fire";
export const STATUS_SPARES_GONE = "All 3 spare parts removed this era";
export const STATUS_RESTORE_FIRST = "Restore the part first";
export const STATUS_ALREADY_REMOVED = "That part is already removed";

export function needBudgetStatus(cost: number): string {
  return `Need ${cost} budget`;
}

export function cardIsUsable(state: MotorWorksState, card: ActionCardId): boolean {
  return canPlayCard(state, card) && !state.rud;
}

export function partIsUsable(state: MotorWorksState, partId: PartId): boolean {
  return canDeletePart(state, partId) && !state.rud;
}

export function cardBlockReason(
  state: MotorWorksState,
  card: ActionCardId,
): string | null {
  if (cardIsUsable(state, card)) return null;
  if (state.rud) return STATUS_RESTORE_FIRST;
  if (state.ap <= 0) return STATUS_NO_MOVES;
  const cost = CARD_BUDGET_COST[card];
  if (cost > 0 && state.budget < cost) return needBudgetStatus(cost);
  return STATUS_NO_MOVES;
}

export function partBlockReason(
  state: MotorWorksState,
  partId: PartId,
): string | null {
  if (partIsUsable(state, partId)) return null;
  if (state.rud) return STATUS_RESTORE_FIRST;
  if (state.deletedParts.includes(partId)) return STATUS_ALREADY_REMOVED;
  if (state.ap <= 0) return STATUS_NO_MOVES;
  if (state.deletedParts.length >= MAX_DELETIONS_PER_ERA) return STATUS_SPARES_GONE;
  return STATUS_NO_MOVES;
}
