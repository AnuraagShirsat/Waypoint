"use client";

import type { ShipmentDetailPanelProps } from "@/types";
import {
  DISCONNECTED_BANNER_TEXT,
  STATUS_COLORS,
  formatEtaDelta,
  formatUtcTimestamp,
  isDisconnected,
} from "./shipmentFormatting";

export function ShipmentDetailPanel({
  shipmentId,
  detail,
  loadState,
  connection,
  onRetry,
}: ShipmentDetailPanelProps) {
  return (
    <section
      aria-label="Shipment detail"
      className="panel-section detail-panel"
    >
      <h2>Shipment Detail</h2>

      {isDisconnected(connection) && (
        <div role="status" className="banner-disconnected">
          {DISCONNECTED_BANNER_TEXT}
        </div>
      )}

      {loadState === "idle" && <p>Select a shipment.</p>}

      {loadState === "loading" && <p>Loading shipment...</p>}

      {loadState === "not_found" && (
        <p role="alert">
          Shipment not found.{shipmentId ? ` (${shipmentId})` : ""}
        </p>
      )}

      {loadState === "error" && (
        <div role="alert">
          <p>Could not load details.</p>
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {loadState === "ready" && detail && (
        <div className="detail-body">
          <div className="detail-header">
            <strong>{detail.id}</strong>
            <span
              className="status-badge"
              style={{
                borderColor: STATUS_COLORS[detail.status],
                color: STATUS_COLORS[detail.status],
              }}
            >
              {detail.status}
            </span>
          </div>

          <dl className="detail-grid">
            <dt>Customer</dt>
            <dd>{detail.customer_name}</dd>

            <dt>Contents</dt>
            <dd>{detail.contents}</dd>

            <dt>Truck</dt>
            <dd>{detail.truck.id}</dd>

            <dt>Route</dt>
            <dd>
              {detail.route.origin_name} → {detail.route.destination_name} (
              {detail.route.id})
            </dd>

            <dt>Promised</dt>
            <dd>{formatUtcTimestamp(detail.promised_at)}</dd>

            <dt>ETA</dt>
            <dd>{detail.eta_at ? formatUtcTimestamp(detail.eta_at) : "Pending first ping"}</dd>

            <dt>ETA vs Promised</dt>
            <dd>{formatEtaDelta(detail.eta_at, detail.promised_at)}</dd>

            <dt>Last Update</dt>
            <dd>{formatUtcTimestamp(detail.truck.last_ping_at)}</dd>
          </dl>

          <h3>Recent Events</h3>
          {detail.recent_events.length === 0 ? (
            <p>No status transitions yet.</p>
          ) : (
            <ul className="event-list">
              {detail.recent_events.slice(0, 5).map((ev, index) => (
                <li key={`${ev.occurred_at}-${index}`}>
                  <span>
                    {ev.from_status ?? "INIT"} → {ev.to_status}
                  </span>{" "}
                  <span>({ev.reason})</span>{" "}
                  <small>{formatUtcTimestamp(ev.occurred_at)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
