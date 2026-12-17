import assert from "node:assert/strict";
import test from "node:test";
import {
  MOCK_DATA_LABEL,
  MOCK_SHIPMENT_DETAILS,
  MOCK_SHIPMENTS,
} from "../src/components/mockShipments.ts";
import {
  formatEtaDelta,
  formatUtcTimestamp,
} from "../src/components/shipmentFormatting.ts";

const UTC_ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

test("MOCK_DATA_LABEL is explicitly MOCK DATA and shipments are sorted by id", () => {
  assert.equal(MOCK_DATA_LABEL, "MOCK DATA");
  assert.ok(MOCK_SHIPMENTS.length >= 5);

  const ids = MOCK_SHIPMENTS.map((s) => s.id);
  const sorted = [...ids].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(ids, sorted);
});

test("MOCK shipments cover all 5 contract statuses", () => {
  const statuses = new Set(MOCK_SHIPMENTS.map((s) => s.status));
  for (const required of [
    "SCHEDULED",
    "IN_TRANSIT",
    "LATE",
    "SILENT",
    "DELIVERED",
  ]) {
    assert.ok(statuses.has(required), `Missing status ${required}`);
  }
});

test("Coordinates follow [lat, lng] order around Scranton and timestamps are UTC ISO", () => {
  for (const item of MOCK_SHIPMENTS) {
    const detail = MOCK_SHIPMENT_DETAILS[item.id];
    assert.ok(detail, `Missing detail for ${item.id}`);
    assert.ok(detail.contents.length > 0);
    assert.ok(detail.customer_name.length > 0);
    assert.ok(detail.route.path.length >= 2);

    assert.ok(
      item.truck.last_lat > 40 && item.truck.last_lat < 43,
      `Expected Scranton-area lat, got ${item.truck.last_lat}`,
    );
    assert.ok(
      item.truck.last_lng < -74 && item.truck.last_lng > -77,
      `Expected Scranton-area lng, got ${item.truck.last_lng}`,
    );

    for (const [lat, lng] of detail.route.path) {
      assert.ok(lat > 40 && lat < 43, `Invalid route lat ${lat}`);
      assert.ok(lng < -74 && lng > -77, `Invalid route lng ${lng}`);
    }

    assert.match(item.promised_at, UTC_ISO_RE);
    assert.match(item.updated_at, UTC_ISO_RE);
    if (item.eta_at !== null) {
      assert.match(item.eta_at, UTC_ISO_RE);
    }
    if (item.truck.last_ping_at !== null) {
      assert.match(item.truck.last_ping_at, UTC_ISO_RE);
    }
  }
});

test("Client ETA delta and UTC timestamp formatting handle early, late, and null values", () => {
  const early = MOCK_SHIPMENT_DETAILS["SHP-1001"];
  assert.match(formatEtaDelta(early.eta_at, early.promised_at), /^-.*early/);

  const late = MOCK_SHIPMENT_DETAILS["SHP-1012"];
  assert.match(formatEtaDelta(late.eta_at, late.promised_at), /^\+.*late/);

  const scheduled = MOCK_SHIPMENT_DETAILS["SHP-1018"];
  assert.equal(formatEtaDelta(scheduled.eta_at, scheduled.promised_at), "N/A (no ETA yet)");
  assert.equal(formatUtcTimestamp(scheduled.truck.last_ping_at), "No pings yet");
});
