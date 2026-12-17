import type { LatLng, ShipmentStatus } from "@/types";
import {
  ALLOWED_TRANSITIONS,
  computeEta as computeEtaRaw,
  computeRemainingMeters as computeRemainingMetersRaw,
  deriveStatus as deriveStatusRaw,
  isAllowedTransition as isAllowedTransitionRaw,
} from "./status-core.mjs";

export { ALLOWED_TRANSITIONS };

export type DeriveStatusInput = {
  currentStatus: ShipmentStatus;
  lastPingAt: Date | null;
  etaAt: Date | null;
  promisedAt: Date;
  now: Date;
  silentAfterSeconds: number;
  isArrival?: boolean;
};

export function isAllowedTransition(
  fromStatus: ShipmentStatus,
  toStatus: ShipmentStatus,
): boolean {
  return isAllowedTransitionRaw(fromStatus, toStatus);
}

export function computeRemainingMeters(
  lat: number,
  lng: number,
  path: readonly LatLng[],
): number {
  return computeRemainingMetersRaw(lat, lng, path);
}

export function computeEta(
  receivedAt: Date,
  remainingMeters: number,
  speedKmh: number,
  minSpeedKmh: number,
): Date {
  return computeEtaRaw(receivedAt, remainingMeters, speedKmh, minSpeedKmh);
}

export function deriveStatus(input: DeriveStatusInput): ShipmentStatus {
  return deriveStatusRaw(input) as ShipmentStatus;
}
