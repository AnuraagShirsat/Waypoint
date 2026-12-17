"use client";

import { useMemo, useState } from "react";
import { useLiveShipments } from "@/lib/client/useLiveShipments";
import { useShipmentDetail } from "@/lib/client/useShipmentDetail";
import type {
  ConnectionState,
  DetailLoadState,
  LoadState,
  ShipmentDetail,
  TruckMarker,
} from "@/types";
import { InventoryPanel } from "./InventoryPanel";
import { MapRegion } from "./MapRegion";
import { ShipmentDetailPanel } from "./ShipmentDetailPanel";
import { ShipmentList } from "./ShipmentList";
import {
  MOCK_DATA_LABEL,
  MOCK_SHIPMENTS,
  MOCK_SHIPMENT_DETAILS,
} from "./mockShipments";
import { formatConnectionLabel } from "./shipmentFormatting";

export type ControlTowerProps = {
  initialMockMode?: boolean;
};

export function ControlTower({ initialMockMode = false }: ControlTowerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const live = useLiveShipments(!initialMockMode);

  const items = initialMockMode ? MOCK_SHIPMENTS : live.items;
  const loadState: LoadState = initialMockMode ? "ready" : live.loadState;
  const connection: ConnectionState = initialMockMode
    ? "live"
    : live.connection;

  const selectedLiveItem = useMemo(
    () => items.find((item) => item.id === selectedId),
    [items, selectedId],
  );

  const liveDetail = useShipmentDetail(
    selectedId,
    selectedLiveItem,
    connection,
    !initialMockMode,
  );

  const markers: TruckMarker[] = useMemo(
    () =>
      items.map((item) => ({
        shipmentId: item.id,
        truckId: item.truck.id,
        lat: item.truck.last_lat,
        lng: item.truck.last_lng,
        status: item.status,
        lastPingAt: item.truck.last_ping_at,
      })),
    [items],
  );

  const mockDetail: ShipmentDetail | null =
    initialMockMode && selectedId
      ? (MOCK_SHIPMENT_DETAILS[selectedId] ?? null)
      : null;

  const selectedDetail: ShipmentDetail | null = initialMockMode
    ? mockDetail
    : liveDetail.detail;

  const detailLoadState: DetailLoadState = initialMockMode
    ? !selectedId
      ? "idle"
      : mockDetail
        ? "ready"
        : "not_found"
    : liveDetail.loadState;

  const selectedRoute = selectedDetail ? selectedDetail.route.path : null;

  const inventoryRefreshTrigger = useMemo(
    () => items.map((item) => `${item.id}:${item.status}:${item.updated_at}`).join("|"),
    [items],
  );

  const connectionClass =
    connection === "live"
      ? "connection-pill connection-live"
      : connection === "offline"
        ? "connection-pill connection-offline"
        : "connection-pill connection-reconnecting";

  const connectionText = initialMockMode
    ? "Connected (Mock)"
    : formatConnectionLabel(connection);

  return (
    <div className="tower-shell">
      <header className="tower-header">
        <div className="tower-title-group">
          <h1>Waypoint</h1>
          {initialMockMode && (
            <span className="mock-badge" aria-label="Using mock data">
              {MOCK_DATA_LABEL}
            </span>
          )}
        </div>
        <span
          className={connectionClass}
          role="status"
          aria-live="polite"
          data-connection-state={connection}
        >
          {connectionText}
        </span>
      </header>

      <main className="tower-main">
        <div className="tower-left">
          <MapRegion
            markers={markers}
            selectedShipmentId={selectedId}
            selectedRoute={selectedRoute}
            loadState={loadState}
            connection={connection}
            onSelectShipment={setSelectedId}
          />
        </div>

        <aside className="tower-right">
          <ShipmentList
            items={items}
            selectedId={selectedId}
            loadState={loadState}
            connection={connection}
            onSelect={setSelectedId}
            onRetry={initialMockMode ? () => {} : live.retry}
          />
          <ShipmentDetailPanel
            shipmentId={selectedId}
            detail={selectedDetail}
            loadState={detailLoadState}
            connection={connection}
            onRetry={initialMockMode ? () => {} : liveDetail.retry}
          />
          <InventoryPanel
            mockMode={initialMockMode}
            connection={connection}
            refreshTrigger={inventoryRefreshTrigger}
          />
        </aside>
      </main>
    </div>
  );
}
