import type { ShipmentDetail, ShipmentListItem } from "@/types";

/**
 * MOCK dataset for Task B3 (no backend API / Realtime calls).
 * Coordinates follow Contract Section 1.7: [lat, lng] around Scranton, PA.
 * Timestamps follow Contract Section 1/3: UTC ISO 8601 strings ("...Z").
 */
export const MOCK_DATA_LABEL = "MOCK DATA" as const;

export const MOCK_SHIPMENT_DETAILS: Record<string, ShipmentDetail> = {
  "SHP-1001": {
    id: "SHP-1001",
    status: "IN_TRANSIT",
    customer_name: "Vance Refrigeration",
    contents: "40 reams A4 white",
    promised_at: "2026-12-17T06:32:00Z",
    eta_at: "2026-12-17T06:28:15Z",
    updated_at: "2026-12-17T06:22:00Z",
    truck: {
      id: "TRK-01",
      last_lat: 41.4148,
      last_lng: -75.6462,
      last_ping_at: "2026-12-17T06:22:00Z",
    },
    route: {
      id: "RT-01",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Dunmore",
      path: [
        [41.409, -75.6624],
        [41.4119, -75.6545],
        [41.4148, -75.6462],
        [41.4174, -75.6391],
        [41.4198, -75.6324],
      ],
    },
    recent_events: [
      {
        from_status: "SCHEDULED",
        to_status: "IN_TRANSIT",
        reason: "first ping received (40 km/h)",
        occurred_at: "2026-12-17T06:20:03Z",
      },
    ],
  },
  "SHP-1002": {
    id: "SHP-1002",
    status: "IN_TRANSIT",
    customer_name: "Lackawanna Legal Group",
    contents: "25 cartons letter 20lb",
    promised_at: "2026-12-17T06:30:00Z",
    eta_at: "2026-12-17T06:27:10Z",
    updated_at: "2026-12-17T06:22:02Z",
    truck: {
      id: "TRK-02",
      last_lat: 41.4201,
      last_lng: -75.6579,
      last_ping_at: "2026-12-17T06:22:02Z",
    },
    route: {
      id: "RT-02",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Green Ridge",
      path: [
        [41.409, -75.6624],
        [41.4145, -75.6602],
        [41.4201, -75.6579],
        [41.4252, -75.6558],
        [41.4295, -75.654],
      ],
    },
    recent_events: [
      {
        from_status: "SCHEDULED",
        to_status: "IN_TRANSIT",
        reason: "first ping received (30 km/h)",
        occurred_at: "2026-12-17T06:20:04Z",
      },
    ],
  },
  "SHP-1003": {
    id: "SHP-1003",
    status: "IN_TRANSIT",
    customer_name: "Scranton Business Park",
    contents: "60 reams recycled",
    promised_at: "2026-12-17T06:33:00Z",
    eta_at: "2026-12-17T06:29:45Z",
    updated_at: "2026-12-17T06:22:01Z",
    truck: {
      id: "TRK-03",
      last_lat: 41.4018,
      last_lng: -75.6862,
      last_ping_at: "2026-12-17T06:22:01Z",
    },
    route: {
      id: "RT-03",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Taylor",
      path: [
        [41.409, -75.6624],
        [41.4055, -75.674],
        [41.4018, -75.6862],
        [41.3982, -75.6981],
        [41.3948, -75.7095],
      ],
    },
    recent_events: [
      {
        from_status: "SCHEDULED",
        to_status: "IN_TRANSIT",
        reason: "first ping received (45 km/h)",
        occurred_at: "2026-12-17T06:20:05Z",
      },
    ],
  },
  "SHP-1007": {
    id: "SHP-1007",
    status: "SILENT",
    customer_name: "Cooper Insurance Group",
    contents: "200 reams A4 white, 20 reams legal",
    promised_at: "2026-12-17T06:36:00Z",
    eta_at: "2026-12-17T06:30:40Z",
    updated_at: "2026-12-17T06:22:01Z",
    truck: {
      id: "TRK-07",
      last_lat: 41.3902,
      last_lng: -75.701,
      last_ping_at: "2026-12-17T06:21:30Z",
    },
    route: {
      id: "RT-07",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Old Forge",
      path: [
        [41.409, -75.6624],
        [41.4004, -75.6805],
        [41.3902, -75.701],
        [41.3805, -75.7189],
        [41.3706, -75.7358],
      ],
    },
    recent_events: [
      {
        from_status: "IN_TRANSIT",
        to_status: "SILENT",
        reason: "no ping for 31s (threshold 30s)",
        occurred_at: "2026-12-17T06:22:01Z",
      },
      {
        from_status: "SCHEDULED",
        to_status: "IN_TRANSIT",
        reason: "first ping received (48 km/h)",
        occurred_at: "2026-12-17T06:20:03Z",
      },
    ],
  },
  "SHP-1012": {
    id: "SHP-1012",
    status: "LATE",
    customer_name: "Jessup Auto Parts",
    contents: "30 reams copier paper",
    promised_at: "2026-12-17T06:36:00Z",
    eta_at: "2026-12-17T06:48:30Z",
    updated_at: "2026-12-17T06:22:03Z",
    truck: {
      id: "TRK-12",
      last_lat: 41.4342,
      last_lng: -75.6085,
      last_ping_at: "2026-12-17T06:22:03Z",
    },
    route: {
      id: "RT-12",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Jessup",
      path: [
        [41.409, -75.6624],
        [41.4215, -75.6352],
        [41.4342, -75.6085],
        [41.4501, -75.5824],
        [41.4665, -75.5566],
      ],
    },
    recent_events: [
      {
        from_status: "IN_TRANSIT",
        to_status: "LATE",
        reason: "ETA 06:48:30Z exceeds promised 06:36:00Z (18 km/h)",
        occurred_at: "2026-12-17T06:21:05Z",
      },
      {
        from_status: "SCHEDULED",
        to_status: "IN_TRANSIT",
        reason: "first ping received (45 km/h)",
        occurred_at: "2026-12-17T06:20:04Z",
      },
    ],
  },
  "SHP-1016": {
    id: "SHP-1016",
    status: "DELIVERED",
    customer_name: "West Side Bakery",
    contents: "10 cartons butcher paper",
    promised_at: "2026-12-17T06:28:00Z",
    eta_at: "2026-12-17T06:21:48Z",
    updated_at: "2026-12-17T06:21:48Z",
    truck: {
      id: "TRK-16",
      last_lat: 41.4105,
      last_lng: -75.6895,
      last_ping_at: "2026-12-17T06:21:48Z",
    },
    route: {
      id: "RT-16",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "West Side",
      path: [
        [41.409, -75.6624],
        [41.4096, -75.6712],
        [41.4101, -75.6803],
        [41.4105, -75.6895],
      ],
    },
    recent_events: [
      {
        from_status: "IN_TRANSIT",
        to_status: "DELIVERED",
        reason: "arrived within 150m of destination",
        occurred_at: "2026-12-17T06:21:48Z",
      },
      {
        from_status: "SCHEDULED",
        to_status: "IN_TRANSIT",
        reason: "first ping received (30 km/h)",
        occurred_at: "2026-12-17T06:16:50Z",
      },
    ],
  },
  "SHP-1018": {
    id: "SHP-1018",
    status: "SCHEDULED",
    customer_name: "Providence Pharmacy",
    contents: "16 reams letter",
    promised_at: "2026-12-17T06:31:00Z",
    eta_at: null,
    updated_at: "2026-12-17T06:20:00Z",
    truck: {
      id: "TRK-18",
      last_lat: 41.409,
      last_lng: -75.6624,
      last_ping_at: null,
    },
    route: {
      id: "RT-18",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Providence",
      path: [
        [41.409, -75.6624],
        [41.4178, -75.6601],
        [41.4267, -75.6577],
        [41.4355, -75.6552],
      ],
    },
    recent_events: [],
  },
  "SHP-1020": {
    id: "SHP-1020",
    status: "SCHEDULED",
    customer_name: "Dalton Township Office",
    contents: "70 reams copier paper",
    promised_at: "2026-12-17T06:41:00Z",
    eta_at: null,
    updated_at: "2026-12-17T06:20:00Z",
    truck: {
      id: "TRK-20",
      last_lat: 41.409,
      last_lng: -75.6624,
      last_ping_at: null,
    },
    route: {
      id: "RT-20",
      origin_name: "Dunder Mifflin Scranton Branch",
      destination_name: "Dalton",
      path: [
        [41.409, -75.6624],
        [41.4408, -75.681],
        [41.4725, -75.6995],
        [41.504, -75.718],
        [41.5356, -75.7366],
      ],
    },
    recent_events: [],
  },
};

export const MOCK_SHIPMENTS: ShipmentListItem[] = Object.values(
  MOCK_SHIPMENT_DETAILS,
)
  .map((detail) => ({
    id: detail.id,
    customer_name: detail.customer_name,
    status: detail.status,
    promised_at: detail.promised_at,
    eta_at: detail.eta_at,
    updated_at: detail.updated_at,
    truck: { ...detail.truck },
  }))
  .sort((a, b) => a.id.localeCompare(b.id));
