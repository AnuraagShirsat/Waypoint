import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  ALLOWED_TRANSITIONS,
  computeEta,
  computeRemainingMeters,
  deriveStatus,
  isAllowedTransition,
} from "./status-core.mjs";

test("Acceptance 1: ping updates ETA and derives IN_TRANSIT within promise; Realtime publication verified", () => {
  const migration = readFileSync(
    resolve(process.cwd(), "supabase/migrations/001_init.sql"),
    "utf8",
  );
  assert.match(migration, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.shipments;/);
  assert.match(migration, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.trucks;/);

  const now = new Date("2026-12-17T06:01:00.000Z");
  const promisedAt = new Date("2026-12-17T06:16:00.000Z");
  const path = [
    [41.409, -75.6624],
    [41.41, -75.6624],
    [41.415, -75.6624],
  ];

  const remainingM = computeRemainingMeters(41.41, -75.6624, path);
  const etaAt = computeEta(now, remainingM, 48, 5);
  const status = deriveStatus({
    currentStatus: "SCHEDULED",
    lastPingAt: now,
    etaAt,
    promisedAt,
    now,
    silentAfterSeconds: 30,
    isArrival: remainingM <= 150,
  });

  assert.equal(status, "IN_TRANSIT");
  assert.equal(isAllowedTransition("SCHEDULED", status), true);
  console.log(
    JSON.stringify({
      case: "1_PING_IN_TRANSIT",
      remaining_m: Math.round(remainingM),
      eta_at: etaAt.toISOString(),
      status,
    }),
  );
});

test("Acceptance 2: no ping for > SILENT threshold derives SILENT; SCHEDULED never becomes SILENT", () => {
  const lastPingAt = new Date("2026-12-17T06:01:30.000Z");
  const now = new Date("2026-12-17T06:02:01.000Z"); // 31s > 30s
  const promisedAt = new Date("2026-12-17T06:16:00.000Z");

  const status = deriveStatus({
    currentStatus: "IN_TRANSIT",
    lastPingAt,
    etaAt: new Date("2026-12-17T06:10:00.000Z"),
    promisedAt,
    now,
    silentAfterSeconds: 30,
  });

  assert.equal(status, "SILENT");
  assert.equal(isAllowedTransition("IN_TRANSIT", "SILENT"), true);
  assert.equal(isAllowedTransition("SCHEDULED", "SILENT"), false);

  const scheduled = deriveStatus({
    currentStatus: "SCHEDULED",
    lastPingAt: null,
    etaAt: null,
    promisedAt,
    now,
    silentAfterSeconds: 30,
  });
  assert.equal(scheduled, "SCHEDULED");

  console.log(
    JSON.stringify({
      case: "2_NO_PING_SILENT",
      elapsed_s: 31,
      threshold_s: 30,
      status,
      scheduled_without_ping: scheduled,
    }),
  );
});

test("Acceptance 3: ETA later than promised_at derives LATE; SILENT beats LATE", () => {
  const now = new Date("2026-12-17T06:01:00.000Z");
  const promisedAt = new Date("2026-12-17T06:16:00.000Z");
  const lateEta = new Date("2026-12-17T06:28:30.000Z");

  const lateStatus = deriveStatus({
    currentStatus: "IN_TRANSIT",
    lastPingAt: now,
    etaAt: lateEta,
    promisedAt,
    now,
    silentAfterSeconds: 30,
  });
  assert.equal(lateStatus, "LATE");
  assert.equal(isAllowedTransition("IN_TRANSIT", "LATE"), true);

  // SILENT wins over LATE when lastPingAt is stale
  const silentBeatsLate = deriveStatus({
    currentStatus: "LATE",
    lastPingAt: new Date("2026-12-17T06:00:00.000Z"),
    etaAt: lateEta,
    promisedAt,
    now,
    silentAfterSeconds: 30,
  });
  assert.equal(silentBeatsLate, "SILENT");

  console.log(
    JSON.stringify({
      case: "3_ETA_LATE",
      eta_at: lateEta.toISOString(),
      promised_at: promisedAt.toISOString(),
      status: lateStatus,
      silent_beats_late: silentBeatsLate,
    }),
  );
});

test("Acceptance 4: DELIVERED shipment stops changing regardless of time or ETA", () => {
  const now = new Date("2026-12-17T07:00:00.000Z");
  const promisedAt = new Date("2026-12-17T06:16:00.000Z");

  const delivered = deriveStatus({
    currentStatus: "DELIVERED",
    lastPingAt: new Date("2026-12-17T06:05:00.000Z"),
    etaAt: new Date("2026-12-17T06:30:00.000Z"),
    promisedAt,
    now,
    silentAfterSeconds: 30,
  });

  assert.equal(delivered, "DELIVERED");
  assert.equal(ALLOWED_TRANSITIONS.DELIVERED.size, 0);
  for (const target of ["SCHEDULED", "IN_TRANSIT", "LATE", "SILENT"]) {
    assert.equal(isAllowedTransition("DELIVERED", target), false);
  }

  console.log(
    JSON.stringify({
      case: "4_DELIVERED_TERMINAL",
      status: delivered,
      allowed_transitions_from_delivered: ALLOWED_TRANSITIONS.DELIVERED.size,
    }),
  );
});
