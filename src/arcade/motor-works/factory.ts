/**
 * Factory-floor bottleneck selector (#392).
 * Pure derivation from Motor Works sim state. No DOM.
 */
import type { MotorWorksState } from "./sim";

export type FactoryStationId = "foundry" | "printers" | "assembly" | "test";

export interface FactoryStation {
  id: FactoryStationId;
  name: string;
  throughput: number;
  bottleneck: boolean;
}

export const FACTORY_STATION_ORDER: readonly FactoryStationId[] = [
  "foundry",
  "printers",
  "assembly",
  "test",
];

const STATION_NAME: Record<FactoryStationId, string> = {
  foundry: "Foundry",
  printers: "3D Printers",
  assembly: "Assembly",
  test: "Test Stand",
};

export function assemblyThroughput(state: MotorWorksState): number {
  return Math.floor((state.thrust + state.flow) / 2) + 5 * state.deletedParts.length;
}

function throughputOf(state: MotorWorksState, id: FactoryStationId): number {
  switch (id) {
    case "foundry":
      return state.thrust;
    case "printers":
      return state.flow;
    case "assembly":
      return assemblyThroughput(state);
    case "test":
      return state.reliability;
  }
}

/** Lowest throughput is the bottleneck; ties go to the earliest station in flow order. */
export function factoryStations(state: MotorWorksState): FactoryStation[] {
  const rows = FACTORY_STATION_ORDER.map((id) => ({
    id,
    name: STATION_NAME[id],
    throughput: throughputOf(state, id),
    bottleneck: false,
  }));
  let best = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i]!.throughput < rows[best]!.throughput) best = i;
  }
  rows[best]!.bottleneck = true;
  return rows;
}

export function bottleneckStation(state: MotorWorksState): FactoryStation {
  return factoryStations(state).find((s) => s.bottleneck)!;
}
