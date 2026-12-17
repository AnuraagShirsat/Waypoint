import type {
  ConnectionState,
  InventoryStatusItem,
  ShipmentStatus,
} from "@/types";

export const STATUS_COLORS: Record<ShipmentStatus, string> = {
  SCHEDULED: "#6b7280",
  IN_TRANSIT: "#1d4ed8",
  LATE: "#d97706",
  SILENT: "#dc2626",
  DELIVERED: "#15803d",
};

export const DISCONNECTED_BANNER_TEXT = "Live updates lost. Reconnecting...";

export function isDisconnected(connection: ConnectionState): boolean {
  return connection === "reconnecting" || connection === "offline";
}

export function formatConnectionLabel(connection: ConnectionState): string {
  switch (connection) {
    case "live":
      return "Connected";
    case "connecting":
    case "reconnecting":
      return "Reconnecting";
    case "offline":
      return "Disconnected";
  }
}

/**
 * Formats an ISO UTC timestamp cleanly without throwing on invalid input.
 */
export function formatUtcTimestamp(iso: string | null): string {
  if (!iso) {
    return "No pings yet";
  }
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) {
    return iso;
  }
  return new Date(ms).toISOString().replace(".000Z", "Z");
}

/**
 * Client-computed signed difference: eta_at - promised_at.
 * Positive means late (after promised); negative means early.
 */
export function formatEtaDelta(
  etaAt: string | null,
  promisedAt: string,
): string {
  if (!etaAt) {
    return "N/A (no ETA yet)";
  }
  const etaMs = Date.parse(etaAt);
  const promisedMs = Date.parse(promisedAt);
  if (Number.isNaN(etaMs) || Number.isNaN(promisedMs)) {
    return "N/A";
  }
  const diffSeconds = Math.round((etaMs - promisedMs) / 1000);
  if (diffSeconds === 0) {
    return "0m 0s (on time)";
  }
  const sign = diffSeconds > 0 ? "+" : "-";
  const absSeconds = Math.abs(diffSeconds);
  const mins = Math.floor(absSeconds / 60);
  const secs = absSeconds % 60;
  const qualifier = diffSeconds > 0 ? "late" : "early";
  return `${sign}${mins}m ${secs}s (${qualifier})`;
}

/**
 * Sorts inventory items with shortages first, then by SKU ascending.
 */
export function sortInventoryItems(
  items: InventoryStatusItem[],
): InventoryStatusItem[] {
  return [...items].sort((a, b) => {
    if (a.shortage !== b.shortage) {
      return a.shortage ? -1 : 1;
    }
    return a.sku.localeCompare(b.sku);
  });
}

/**
 * Formats days_of_cover for table display (null represents infinite cover).
 */
export function formatDaysOfCover(daysOfCover: number | null): string {
  return daysOfCover === null ? "∞" : daysOfCover.toFixed(1);
}
