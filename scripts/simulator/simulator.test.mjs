import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  createSimulationState,
  postPingWithRetry,
  runSimulator,
  stepSimulation,
} from "./engine.mjs";

const noopLogger = { log: () => {}, warn: () => {}, error: () => {} };
const noSleep = async () => {};

test("Acceptance 1: moves departed trucks along route and posts valid pings to /api/pings", async () => {
  const posted = [];
  const fakeFetch = async (url, init) => {
    posted.push({
      url: String(url),
      apiKey: init.headers["x-api-key"],
      body: JSON.parse(init.body),
    });
    return new Response(JSON.stringify({ accepted: true }), { status: 200 });
  };

  const simState = createSimulationState({
    seed: "demo-1",
    startTime: new Date("2026-12-17T06:00:00.000Z"),
  });

  await stepSimulation(simState, {
    tickSeconds: 3,
    apiUrl: "http://localhost:3000",
    apiKey: "test-key",
    fetchImpl: fakeFetch,
    sleepFn: noSleep,
    logger: noopLogger,
  });

  // 17 trucks depart at T0=0s; TRK-18/19/20 have departAfterS 120/180/240
  assert.equal(posted.length, 17);
  assert.equal(posted[0].url, "http://localhost:3000/api/pings");
  assert.equal(posted[0].apiKey, "test-key");
  assert.equal(posted[0].body.ping_id, "TRK-01:000000");
  assert.equal(posted[0].body.recorded_at, "2026-12-17T06:00:03.000Z");
  assert.ok(posted[0].body.speed_kmh > 0);
});

test("Acceptance 2: TRK-07 stops pings at T0+90s (recovers only if recoverAfterS is set) and TRK-12 slows at T0+60s", async () => {
  const sentByTruck = new Map();
  const fakeFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (!sentByTruck.has(body.truck_id)) sentByTruck.set(body.truck_id, []);
    sentByTruck.get(body.truck_id).push(body);
    return new Response(JSON.stringify({ accepted: true }), { status: 200 });
  };

  // Default: no recovery
  await runSimulator({
    apiUrl: "http://localhost:3000",
    apiKey: "test-key",
    tickSeconds: 30,
    maxTicks: 5, // T+30, T+60, T+90, T+120, T+150
    fetchImpl: fakeFetch,
    sleepFn: noSleep,
    logger: noopLogger,
  });

  const trk07Pings = sentByTruck.get("TRK-07") ?? [];
  assert.equal(trk07Pings.length, 2); // Only T+30 and T+60; silent at T+90, T+120, T+150

  const trk12Pings = sentByTruck.get("TRK-12") ?? [];
  assert.equal(trk12Pings[0].speed_kmh, 45); // T+30
  assert.equal(trk12Pings[1].speed_kmh, 18); // T+60 (45 * 0.4)

  // With recoverAfterS = 60: silent at T+90 and T+120, recovers at T+150
  const sentWithRecovery = new Map();
  await runSimulator({
    apiUrl: "http://localhost:3000",
    apiKey: "test-key",
    tickSeconds: 30,
    recoverAfterS: 60,
    maxTicks: 5,
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      if (!sentWithRecovery.has(body.truck_id)) sentWithRecovery.set(body.truck_id, []);
      sentWithRecovery.get(body.truck_id).push(body);
      return new Response(JSON.stringify({ accepted: true }), { status: 200 });
    },
    sleepFn: noSleep,
    logger: noopLogger,
  });

  assert.equal((sentWithRecovery.get("TRK-07") ?? []).length, 3); // T+30, T+60, T+150
});

test("Acceptance 3: truck reaching end of route sends final ping at destination and stops", async () => {
  const trk16Pings = [];
  const simState = createSimulationState({ startTime: new Date("2026-12-17T06:00:00.000Z") });
  const trk16 = simState.trucks.find((t) => t.spec.truckId === "TRK-16");
  const lastPoint = trk16.path[trk16.path.length - 1];

  // Run enough 60s ticks for TRK-16 (2.5 km @ 30 km/h = ~5 min) to finish
  for (let i = 0; i < 8; i++) {
    await stepSimulation(simState, {
      tickSeconds: 60,
      apiUrl: "http://localhost:3000",
      apiKey: "test-key",
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(init.body);
        if (body.truck_id === "TRK-16") trk16Pings.push(body);
        return new Response(JSON.stringify({ accepted: true }), { status: 200 });
      },
      sleepFn: noSleep,
      logger: noopLogger,
    });
  }

  assert.equal(trk16.finished, true);
  const finalPing = trk16Pings[trk16Pings.length - 1];
  assert.equal(finalPing.lat, lastPoint[0]);
  assert.equal(finalPing.lng, lastPoint[1]);
});

test("Acceptance 4: deterministic with seed and supports clean stop/restart", async () => {
  const runOnce = async (seed) => {
    const out = [];
    const simState = createSimulationState({
      seed,
      startTime: new Date("2026-12-17T06:00:00.000Z"),
    });
    await stepSimulation(simState, {
      tickSeconds: 3,
      apiUrl: "http://localhost:3000",
      apiKey: "test-key",
      fetchImpl: async (_url, init) => {
        out.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ accepted: true }), { status: 200 });
      },
      sleepFn: noSleep,
      logger: noopLogger,
    });
    return out;
  };

  const a = await runOnce("hack-seed-42");
  const b = await runOnce("hack-seed-42");
  assert.deepEqual(a, b);

  // Clean abort does not throw
  const controller = new AbortController();
  controller.abort();
  await runSimulator({
    apiUrl: "http://localhost:3000",
    apiKey: "test-key",
    signal: controller.signal,
    sleepFn: noSleep,
    logger: noopLogger,
  });
});

test("Acceptance 5: logs error, pauses, retries on ingest failure, and does not crash", async () => {
  let attempts = 0;
  let pauses = 0;
  const warnings = [];
  const errors = [];

  const result = await postPingWithRetry({
    apiUrl: "http://localhost:3000",
    apiKey: "test-key",
    payload: {
      ping_id: "TRK-01:000000",
      truck_id: "TRK-01",
      lat: 41.409,
      lng: -75.6624,
      speed_kmh: 40,
      recorded_at: "2026-12-17T06:00:03.000Z",
    },
    maxRetries: 2,
    retryDelayMs: 50,
    sleepFn: async () => {
      pauses += 1;
    },
    fetchImpl: async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("ECONNREFUSED");
      }
      return new Response(JSON.stringify({ accepted: true }), { status: 200 });
    },
    logger: {
      log: () => {},
      warn: (m) => warnings.push(m),
      error: (m) => errors.push(m),
    },
  });

  assert.equal(result.ok, true);
  assert.equal(attempts, 3);
  assert.equal(pauses, 2);
  assert.equal(warnings.length, 2);
  assert.equal(errors.length, 0);
});

test("Acceptance 6: CLI documents run command and flags at top of script", () => {
  const src = readFileSync(resolve(process.cwd(), "scripts/simulator/index.mjs"), "utf8");
  assert.match(src, /npm run simulate/);
  assert.match(src, /--seed/);
  assert.match(src, /--tick/);
  assert.match(src, /--url/);
  assert.match(src, /--recover-after/);
});
