"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { MapRegionProps } from "@/types";
import {
  DISCONNECTED_BANNER_TEXT,
  STATUS_COLORS,
  isDisconnected,
} from "./shipmentFormatting";

const SCRANTON_CENTER: [number, number] = [41.409, -75.6624];
const DEFAULT_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function MapRegion({
  markers,
  selectedShipmentId,
  selectedRoute,
  loadState,
  connection,
  onSelectShipment,
}: MapRegionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markersLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const routeLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const onSelectRef = useRef(onSelectShipment);

  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectShipment;
  }, [onSelectShipment]);

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      const container = containerRef.current;
      if (!container || mapRef.current) {
        return;
      }
      try {
        const L = await import("leaflet");
        if (cancelled || !containerRef.current) {
          return;
        }
        leafletRef.current = L;

        const map = L.map(containerRef.current, {
          center: SCRANTON_CENTER,
          zoom: 12,
        });

        const tileUrl =
          process.env.NEXT_PUBLIC_MAP_TILE_URL || DEFAULT_TILE_URL;
        L.tileLayer(tileUrl, {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map);

        routeLayerRef.current = L.layerGroup().addTo(map);
        markersLayerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
        setMapReady(true);
      } catch {
        if (!cancelled) {
          setMapFailed(true);
        }
      }
    }

    void initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersLayerRef.current = null;
        routeLayerRef.current = null;
        leafletRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const markersLayer = markersLayerRef.current;
    const routeLayer = routeLayerRef.current;
    if (!mapReady || !L || !markersLayer || !routeLayer) {
      return;
    }

    routeLayer.clearLayers();
    if (selectedRoute && selectedRoute.length >= 2) {
      L.polyline(selectedRoute, {
        color: "#111827",
        weight: 3,
        dashArray: "6 4",
      }).addTo(routeLayer);
    }

    markersLayer.clearLayers();
    const stale = isDisconnected(connection);

    for (const marker of markers) {
      const isSelected = marker.shipmentId === selectedShipmentId;
      const color = STATUS_COLORS[marker.status];
      const icon = L.divIcon({
        className: "waypoint-marker-wrapper",
        html: `<div class="waypoint-marker${isSelected ? " selected" : ""}${stale ? " stale" : ""}" data-shipment-id="${marker.shipmentId}" data-status="${marker.status}" style="border-color:${color};"><span class="waypoint-marker-dot" style="background:${color};"></span><span class="waypoint-marker-label">${marker.truckId} (${marker.status})</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const leafletMarker = L.marker([marker.lat, marker.lng], {
        icon,
        title: `${marker.truckId} — ${marker.shipmentId} (${marker.status})`,
        keyboard: true,
      });

      leafletMarker.on("click", () => {
        onSelectRef.current(marker.shipmentId);
      });

      leafletMarker.addTo(markersLayer);
    }
  }, [mapReady, markers, selectedShipmentId, selectedRoute, connection]);

  const showLoading = !mapFailed && (!mapReady || loadState === "loading");
  const showEmpty =
    mapReady &&
    !mapFailed &&
    loadState === "ready" &&
    markers.length === 0;

  return (
    <section aria-label="Live map" className="map-region">
      {isDisconnected(connection) && (
        <div role="status" className="banner-disconnected map-banner">
          {DISCONNECTED_BANNER_TEXT}
        </div>
      )}

      <div
        ref={containerRef}
        className="map-canvas"
        aria-hidden={mapFailed}
      />

      {mapFailed && (
        <div className="map-overlay" role="alert">
          Map unavailable
        </div>
      )}

      {showLoading && (
        <div className="map-overlay" role="status">
          Loading map...
        </div>
      )}

      {!mapFailed && loadState === "error" && (
        <div className="map-overlay" role="alert">
          Could not load shipments.
        </div>
      )}

      {showEmpty && (
        <div className="map-overlay" role="status">
          No trucks to show. Run <code>npm run demo:reset</code>.
        </div>
      )}
    </section>
  );
}
