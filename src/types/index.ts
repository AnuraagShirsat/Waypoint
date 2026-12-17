import { z } from "zod";

// Section 1.7: Shared type definitions
export const SHIPMENT_STATUSES = [
  "SCHEDULED",
  "IN_TRANSIT",
  "LATE",
  "SILENT",
  "DELIVERED",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];
export const ShipmentStatusSchema = z.enum(SHIPMENT_STATUSES);

export type LatLng = [number, number]; // [lat, lng]
export const LatLngSchema = z.tuple([z.number(), z.number()]);

// Section 3: API error shape
export type ApiError = {
  error: { code: string; message: string; details?: unknown };
};

// Section 3.3: Ping ingest payload schema and type
export const PingInput = z
  .object({
    ping_id: z.string().min(3).max(64).regex(/^[A-Za-z0-9:_-]+$/),
    truck_id: z.string().regex(/^TRK-\d{2,3}$/),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    speed_kmh: z.number().min(0).max(150),
    recorded_at: z.string().datetime(), // reject if more than 60 s in the future
  })
  .strict();
export type PingInput = z.infer<typeof PingInput>;

// Section 4: Realtime payload schemas and types
export const TruckRowSchema = z.object({
  id: z.string(),
  last_lat: z.number(),
  last_lng: z.number(),
  last_ping_at: z.string().nullable(),
});
export type TruckRow = z.infer<typeof TruckRowSchema>;

export const ShipmentRowSchema = z.object({
  id: z.string(),
  customer_name: z.string(),
  contents: z.string(),
  truck_id: z.string(),
  route_id: z.string(),
  status: ShipmentStatusSchema,
  promised_at: z.string(),
  eta_at: z.string().nullable(),
  updated_at: z.string(),
});
export type ShipmentRow = z.infer<typeof ShipmentRowSchema>;

export type LiveEvent<Row> = {
  schema: "public";
  table: "shipments" | "trucks";
  eventType: "UPDATE";
  commit_timestamp: string;
  new: Row;
  old: { id: string }; // default replica identity: only the primary key
};

// Section 6: UI state, view models, and component props
export type LoadState = "loading" | "ready" | "error";
export type DetailLoadState = "idle" | "loading" | "ready" | "error" | "not_found";
export type ConnectionState = "connecting" | "live" | "reconnecting" | "offline";

export const TruckSummarySchema = TruckRowSchema;
export type TruckSummary = TruckRow;

export const ShipmentListItemSchema = z.object({
  id: z.string(),
  customer_name: z.string(),
  status: ShipmentStatusSchema,
  promised_at: z.string(),
  eta_at: z.string().nullable(),
  updated_at: z.string(),
  truck: TruckSummarySchema,
});
export type ShipmentListItem = z.infer<typeof ShipmentListItemSchema>;

export const ShipmentsListResponseSchema = z.object({
  shipments: z.array(ShipmentListItemSchema),
});

export const ShipmentDetailSchema = z.object({
  id: z.string(),
  status: ShipmentStatusSchema,
  customer_name: z.string(),
  contents: z.string(),
  promised_at: z.string(),
  eta_at: z.string().nullable(),
  updated_at: z.string(),
  truck: TruckSummarySchema,
  route: z.object({
    id: z.string(),
    origin_name: z.string(),
    destination_name: z.string(),
    path: z.array(LatLngSchema),
  }),
  recent_events: z.array(
    z.object({
      from_status: ShipmentStatusSchema.nullable(),
      to_status: ShipmentStatusSchema,
      reason: z.string(),
      occurred_at: z.string(),
    }),
  ),
});
export type ShipmentDetail = z.infer<typeof ShipmentDetailSchema>;

export const ShipmentDetailResponseSchema = z.object({
  shipment: ShipmentDetailSchema,
});

// Map-library-agnostic: the spike's library is hidden inside MapRegion.
export type TruckMarker = {
  shipmentId: string;
  truckId: string;
  lat: number;
  lng: number;
  status: ShipmentStatus;
  lastPingAt: string | null;
};

export type MapRegionProps = {
  markers: TruckMarker[];
  selectedShipmentId: string | null;
  selectedRoute: LatLng[] | null; // from detail; null if none selected or not loaded
  loadState: LoadState;
  connection: ConnectionState;
  onSelectShipment: (shipmentId: string) => void;
};

export type ShipmentListProps = {
  items: ShipmentListItem[];
  selectedId: string | null;
  loadState: LoadState;
  connection: ConnectionState;
  onSelect: (shipmentId: string) => void;
  onRetry: () => void;
};

export type ShipmentDetailPanelProps = {
  shipmentId: string | null;
  detail: ShipmentDetail | null;
  loadState: DetailLoadState;
  connection: ConnectionState;
  onRetry: () => void;
};
