"use client";

import type { ShipmentListProps } from "@/types";
import {
  DISCONNECTED_BANNER_TEXT,
  STATUS_COLORS,
  formatUtcTimestamp,
  isDisconnected,
} from "./shipmentFormatting";

export function ShipmentList({
  items,
  selectedId,
  loadState,
  connection,
  onSelect,
  onRetry,
}: ShipmentListProps) {
  const sortedItems = [...items].sort((a, b) => a.id.localeCompare(b.id));

  return (
    <section aria-label="Shipments" className="panel-section list-panel">
      <h2>Shipments ({sortedItems.length})</h2>

      {isDisconnected(connection) && (
        <div role="status" className="banner-disconnected">
          {DISCONNECTED_BANNER_TEXT}{" "}
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {loadState === "loading" && <p>Loading shipments...</p>}

      {loadState === "error" && (
        <div role="alert">
          <p>Could not load shipments.</p>
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {loadState === "ready" && sortedItems.length === 0 && (
        <p>
          No shipments. Run <code>npm run demo:reset</code>.
        </p>
      )}

      {loadState === "ready" && sortedItems.length > 0 && (
        <ul className="shipment-list">
          {sortedItems.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-pressed={isSelected}
                  data-shipment-id={item.id}
                  className={
                    isSelected ? "shipment-row selected" : "shipment-row"
                  }
                >
                  <span className="shipment-row-top">
                    <strong>{item.id}</strong>
                    <span
                      className="status-badge"
                      style={{
                        borderColor: STATUS_COLORS[item.status],
                        color: STATUS_COLORS[item.status],
                      }}
                    >
                      {item.status}
                    </span>
                  </span>
                  <span className="shipment-row-meta">
                    {item.customer_name} · {item.truck.id}
                  </span>
                  <span className="shipment-row-time">
                    ETA: {item.eta_at ? formatUtcTimestamp(item.eta_at) : "—"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
