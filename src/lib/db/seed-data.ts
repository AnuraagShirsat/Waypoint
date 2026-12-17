import type { LatLng, ShipmentRow, TruckRow } from "../../types";
import {
  HUB_COORDS,
  HUB_NAME,
  IS_MOCK_SEED_DATA,
  MOCK_SCENARIO_SPECS,
  buildDensifiedPath,
  buildSeedSnapshot as buildSeedSnapshotRaw,
} from "./seed-core.mjs";

export { HUB_COORDS, HUB_NAME, IS_MOCK_SEED_DATA, MOCK_SCENARIO_SPECS, buildDensifiedPath };

export type RouteRow = {
  id: string;
  origin_name: string;
  destination_name: string;
  path: LatLng[];
};

export function buildSeedSnapshot(now: Date = new Date()): {
  isMock: true;
  routes: RouteRow[];
  trucks: TruckRow[];
  shipments: ShipmentRow[];
} {
  return buildSeedSnapshotRaw(now) as {
    isMock: true;
    routes: RouteRow[];
    trucks: TruckRow[];
    shipments: ShipmentRow[];
  };
}
