/**
 * Rocket assembly orientation (#398 / #411).
 * Pure state, no DOM, no storage, no timers.
 * The player may place the 4 core parts in any order.
 */

export const ASSEMBLY_PART_IDS = [
  "turbopump",
  "injector",
  "chamber",
  "nozzle",
] as const;

export type AssemblyPartId = (typeof ASSEMBLY_PART_IDS)[number];

export interface AssemblyPart {
  id: AssemblyPartId;
  name: string;
  teach: string;
}

export const ASSEMBLY_PARTS: readonly AssemblyPart[] = [
  {
    id: "turbopump",
    name: "Turbopump",
    teach: "The turbopump pushes fuel and oxygen into the motor.",
  },
  {
    id: "injector",
    name: "Injector",
    teach: "The injector sprays that fuel into the chamber.",
  },
  {
    id: "chamber",
    name: "Combustion Chamber",
    teach: "The chamber is where the fuel burns.",
  },
  {
    id: "nozzle",
    name: "Nozzle",
    teach: "The nozzle aims the hot gas down, and that push is thrust.",
  },
];

export const ASSEMBLY_SUMMARY =
  "Turbopump feeds fuel → Injector sprays → Chamber burns → Nozzle pushes thrust.";

export const ASSEMBLY_WRONG_SOCKET =
  "That part goes in the glowing outline with the same name.";

export const ASSEMBLY_HINT =
  "Drag a part onto the glowing outline with the same name. Or tap a part, then tap that outline.";

export const ASSEMBLY_STAGE_HINT =
  "Drag each part onto its glowing outline. Any order is fine.";

const DROP_SHORT_NAME: Record<AssemblyPartId, string> = {
  turbopump: "Turbopump",
  injector: "Injector",
  chamber: "Chamber",
  nozzle: "Nozzle",
};

export function assemblyDropLabel(id: AssemblyPartId): string {
  return `Drop ${DROP_SHORT_NAME[id]} Here`;
}

export interface AssemblyHintState {
  readonly visible: boolean;
}

export function createAssemblyHint(): AssemblyHintState {
  return { visible: true };
}

export function dismissAssemblyHint(state: AssemblyHintState): AssemblyHintState {
  if (!state.visible) return state;
  return { visible: false };
}

export interface AssemblyState {
  readonly selected: AssemblyPartId | null;
  readonly placed: Readonly<Record<AssemblyPartId, boolean>>;
  readonly lastPlaced: AssemblyPartId | null;
  readonly rejected: boolean;
}

export function isAssemblyPartId(value: string): value is AssemblyPartId {
  return (ASSEMBLY_PART_IDS as readonly string[]).includes(value);
}

export function assemblyPart(id: AssemblyPartId): AssemblyPart {
  return ASSEMBLY_PARTS.find((part) => part.id === id)!;
}

function emptyPlaced(): Record<AssemblyPartId, boolean> {
  return {
    turbopump: false,
    injector: false,
    chamber: false,
    nozzle: false,
  };
}

export function createAssembly(): AssemblyState {
  return {
    selected: null,
    placed: emptyPlaced(),
    lastPlaced: null,
    rejected: false,
  };
}

export function selectPart(state: AssemblyState, partId: string): AssemblyState {
  if (!isAssemblyPartId(partId)) return state;
  if (state.placed[partId]) return state;
  if (state.selected === partId && !state.rejected) return state;
  return {
    ...state,
    selected: partId,
    rejected: false,
  };
}

export function placePart(
  state: AssemblyState,
  partId: string,
  socketId: string,
): AssemblyState {
  if (!isAssemblyPartId(partId)) return state;
  if (state.placed[partId]) return state;
  if (!isAssemblyPartId(socketId) || partId !== socketId) {
    return {
      ...state,
      selected: partId,
      lastPlaced: null,
      rejected: true,
    };
  }
  return {
    selected: null,
    placed: { ...state.placed, [partId]: true },
    lastPlaced: partId,
    rejected: false,
  };
}

export function isAssemblyComplete(state: AssemblyState): boolean {
  return ASSEMBLY_PART_IDS.every((id) => state.placed[id]);
}

export function placedAssemblyCount(state: AssemblyState): number {
  return ASSEMBLY_PART_IDS.filter((id) => state.placed[id]).length;
}

/** True when this flow step and every step above it are already placed. */
export function flowLitThrough(
  state: AssemblyState,
  partId: AssemblyPartId,
): boolean {
  for (const id of ASSEMBLY_PART_IDS) {
    if (!state.placed[id]) return false;
    if (id === partId) return true;
  }
  return false;
}
