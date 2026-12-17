import { haversineMeters } from "./seed-core.mjs";

/**
 * Allowed status transitions per docs/CONTRACT.md Section 2.2.
 * Any transition not in this table (including any change from DELIVERED
 * or SCHEDULED -> SILENT) is rejected.
 */
export const ALLOWED_TRANSITIONS = {
  SCHEDULED: new Set(["IN_TRANSIT", "LATE"]),
  IN_TRANSIT: new Set(["LATE", "SILENT", "DELIVERED"]),
  LATE: new Set(["IN_TRANSIT", "SILENT", "DELIVERED"]),
  SILENT: new Set(["IN_TRANSIT", "LATE", "DELIVERED"]),
  DELIVERED: new Set(),
};

/**
 * @param {string} fromStatus
 * @param {string} toStatus
 * @returns {boolean}
 */
export function isAllowedTransition(fromStatus, toStatus) {
  if (fromStatus === toStatus) return true;
  const allowed = ALLOWED_TRANSITIONS[/** @type {keyof typeof ALLOWED_TRANSITIONS} */ (fromStatus)];
  return Boolean(allowed && allowed.has(toStatus));
}

/**
 * Snap a position to the nearest vertex on a route path and return
 * the remaining distance in meters to the final vertex.
 * @param {number} lat
 * @param {number} lng
 * @param {ReadonlyArray<readonly [number, number]>} path
 * @returns {number}
 */
export function computeRemainingMeters(lat, lng, path) {
  if (path.length === 0) return 0;

  let nearestIdx = 0;
  let nearestDist = haversineMeters([lat, lng], path[0]);

  for (let i = 1; i < path.length; i++) {
    const d = haversineMeters([lat, lng], path[i]);
    if (d < nearestDist) {
      nearestDist = d;
      nearestIdx = i;
    }
  }

  let remaining = nearestDist;
  for (let i = nearestIdx; i < path.length - 1; i++) {
    remaining += haversineMeters(path[i], path[i + 1]);
  }
  return remaining;
}

/**
 * Compute ETA from receive time, remaining route distance, and speed.
 * @param {Date} receivedAt
 * @param {number} remainingMeters
 * @param {number} speedKmh
 * @param {number} minSpeedKmh
 * @returns {Date}
 */
export function computeEta(receivedAt, remainingMeters, speedKmh, minSpeedKmh) {
  const effectiveSpeedKmh = Math.max(speedKmh, minSpeedKmh);
  const speedMps = (effectiveSpeedKmh * 1000) / 3600;
  const secondsRemaining = remainingMeters / speedMps;
  return new Date(receivedAt.getTime() + Math.round(secondsRemaining * 1000));
}

/**
 * Pure status derivation matching docs/CONTRACT.md Section 2.3.
 * Evaluates rules in strict priority order and stops at the first match.
 * @param {{
 *   currentStatus: string,
 *   lastPingAt: Date | null,
 *   etaAt: Date | null,
 *   promisedAt: Date,
 *   now: Date,
 *   silentAfterSeconds: number,
 *   isArrival?: boolean,
 * }} input
 */
export function deriveStatus(input) {
  if (input.currentStatus === "DELIVERED") {
    return "DELIVERED";
  }
  if (input.isArrival) {
    return "DELIVERED";
  }
  if (input.lastPingAt === null) {
    return "SCHEDULED";
  }
  if (input.now.getTime() - input.lastPingAt.getTime() > input.silentAfterSeconds * 1000) {
    return "SILENT";
  }
  if (
    (input.etaAt !== null && input.etaAt.getTime() > input.promisedAt.getTime()) ||
    input.now.getTime() > input.promisedAt.getTime()
  ) {
    return "LATE";
  }
  return "IN_TRANSIT";
}
