"use client";

import { useState } from "react";
import type { DetailLoadState, ShipmentDetail, TruckMarker } from "@/types";
import { MapRegion } from "./MapRegion";
import { ShipmentDetailPanel } from "./ShipmentDetailPanel";
import { ShipmentList } from "./ShipmentList";
import {
  MOCK_DATA_LABEL,
  MOCK_SHIPMENTS,
  MOCK_SHIPMENT_DETAILS,
} from "./mockShipments";

export function ControlTower() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const items = MOCK_SHIPMENTS;
  const markers: TruckMarker[] = items.map((item) => ({
    shipmentId: item.id,
    truckId: item.truck.id,
    lat: item.truck.last_lat,
    lng: item.truck.last_lng,
    status: item.status,
    lastPingAt: item.truck.last_ping_at,
  }));

  const selectedDetail: ShipmentDetail | null = selectedId
    ? (MOCK_SHIPMENT_DETAILS[selectedId] ?? null)
    : null;

  const detailLoadState: DetailLoadState = !selectedId
    ? "idle"
    : selectedDetail
      ? "ready"
      : "not_found";

  const selectedRoute = selectedDetail ? selectedDetail.route.path : null;

  return (
    <div className="tower-shell">
      <header className="tower-header">
        <div className="tower-title-group">
          <h1>Waypoint</h1>
          <span className="mock-badge" aria-label="Using mock data">
            {MOCK_DATA_LABEL}
          </span>
        </div>
        <span className="connection-pill">Status: Live (Mock)</span>
      </header>

      <main className="tower-main">
        <div className="tower-left">
          <MapRegion
            markers={markers}
            selectedShipmentId={selectedId}
            selectedRoute={selectedRoute}
            loadState="ready"
            connection="live"
            onSelectShipment={setSelectedId}
          />
        </div>

        <aside className="tower-right">
          <ShipmentList
            items={items}
            selectedId={selectedId}
            loadState="ready"
            connection="live"
            onSelect={setSelectedId}
            onRetry={() => {}}
          />
          <ShipmentDetailPanel
            shipmentId={selectedId}
            detail={selectedDetail}
            loadState={detailLoadState}
            connection="live"
            onRetry={() => {}}
          />
        </aside>
      </main>
    </div>
  );
}
