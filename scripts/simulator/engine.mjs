import {
  MOCK_SCENARIO_SPECS,
  buildSeedSnapshot,
  haversineMeters,
} from "../../src/lib/db/seed-core.mjs";

/**
 * Deterministic Mulberry32 PRNG for reproducible simulation runs when `--seed` is set.
 * @param {number} seed
 * @returns {() => number}
 */
export function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hash a string or number seed into a 32-bit unsigned integer.
 * @param {string | number} rawSeed
 * @returns {number}
 */
export function normalizeSeed(rawSeed) {
  if (typeof rawSeed === "number" && Number.isFinite(rawSeed)) {
    return rawSeed >>> 0;
  }
  const str = String(rawSeed);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Precompute segment lengths and total length in metres for a polyline.
 * @param {Array<[number, number]>} path
 */
export function measurePath(path) {
  const segmentLengths = [];
  let totalLengthM = 0;
  for (let i = 1; i < path.length; i++) {
    const len = haversineMeters(path[i - 1], path[i]);
    segmentLengths.push(len);
    totalLengthM += len;
  }
  return { segmentLengths, totalLengthM };
}

/**
 * Interpolate [lat, lng] at `distanceM` along a polyline.
 * @param {Array<[number, number]>} path
 * @param {number[]} segmentLengths
 * @param {number} totalLengthM
 * @param {number} distanceM
 */
export function interpolateAlongPath(path, segmentLengths, totalLengthM, distanceM) {
  if (distanceM <= 0 || path.length === 1) {
    return { lat: path[0][0], lng: path[0][1], arrived: false };
  }
  if (distanceM >= totalLengthM) {
    const last = path[path.length - 1];
    return { lat: last[0], lng: last[1], arrived: true };
  }

  let remaining = distanceM;
  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (remaining <= segLen || segLen === 0) {
      const t = segLen === 0 ? 0 : remaining / segLen;
      const a = path[i];
      const b = path[i + 1];
      return {
        lat: Number((a[0] + (b[0] - a[0]) * t).toFixed(6)),
        lng: Number((a[1] + (b[1] - a[1]) * t).toFixed(6)),
        arrived: false,
      };
    }
    remaining -= segLen;
  }

  const last = path[path.length - 1];
  return { lat: last[0], lng: last[1], arrived: true };
}

/**
 * Format `ping_id` as `<truck_id>:<seq zero-padded to 6>`.
 * @param {string} truckId
 * @param {number} seq
 */
export function formatPingId(truckId, seq) {
  return `${truckId}:${String(seq).padStart(6, "0")}`;
}

/**
 * @param {number} ms
 * @param {AbortSignal} [signal]
 */
export function defaultSleep(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (signal) {
      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };
      if (signal.aborted) {
        clearTimeout(timer);
        resolve();
      } else {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    }
  });
}

/**
 * Send one ping to POST /api/pings, retrying on network errors or 5xx responses without throwing.
 * @param {{
 *   apiUrl: string,
 *   apiKey: string,
 *   payload: {
 *     ping_id: string,
 *     truck_id: string,
 *     lat: number,
 *     lng: number,
 *     speed_kmh: number,
 *     recorded_at: string,
 *   },
 *   fetchImpl?: typeof fetch,
 *   maxRetries?: number,
 *   retryDelayMs?: number,
 *   sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>,
 *   signal?: AbortSignal,
 *   logger?: Pick<Console, "log" | "warn" | "error">,
 * }} params
 */
export async function postPingWithRetry({
  apiUrl,
  apiKey,
  payload,
  fetchImpl = fetch,
  maxRetries = 3,
  retryDelayMs = 2000,
  sleepFn = defaultSleep,
  signal,
  logger = console,
}) {
  const endpoint = `${apiUrl.replace(/\/+$/, "")}/api/pings`;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      return { ok: false, aborted: true };
    }

    try {
      const res = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal,
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: true, status: res.status, data };
      }

      const body = await res.text().catch(() => "");
      if (res.status >= 500 && attempt < maxRetries) {
        logger.warn(
          `[sim] ${payload.ping_id} ingest returned ${res.status}; retrying in ${retryDelayMs}ms (attempt ${attempt + 1}/${maxRetries})`,
        );
        await sleepFn(retryDelayMs, signal);
        continue;
      }

      logger.error(`[sim] ${payload.ping_id} ingest failed (${res.status}): ${body}`);
      return { ok: false, status: res.status, error: body };
    } catch (err) {
      if (signal?.aborted) {
        return { ok: false, aborted: true };
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (attempt < maxRetries) {
        logger.warn(
          `[sim] ${payload.ping_id} network error (${msg}); retrying in ${retryDelayMs}ms (attempt ${attempt + 1}/${maxRetries})`,
        );
        await sleepFn(retryDelayMs, signal);
        continue;
      }
      logger.error(`[sim] ${payload.ping_id} failed after ${maxRetries} retries: ${msg}`);
      return { ok: false, error: msg };
    }
  }

  return { ok: false };
}

/**
 * Create mutable simulation state for all 20 trucks from MOCK_SCENARIO_SPECS.
 * @param {{ seed?: string | number, seqOffset?: number, startTime?: Date }} [options]
 */
export function createSimulationState(options = {}) {
  const startTime = options.startTime ?? new Date();
  const snapshot = buildSeedSnapshot(startTime);
  const routeById = new Map(snapshot.routes.map((r) => [r.id, r]));
  const rng =
    options.seed !== undefined ? createSeededRng(normalizeSeed(options.seed)) : null;
  const baseSeq = options.seqOffset ?? 0;

  const trucks = MOCK_SCENARIO_SPECS.map((spec) => {
    const route = routeById.get(spec.routeId);
    if (!route) {
      throw new Error(`Missing route ${spec.routeId} for ${spec.truckId}`);
    }
    const { segmentLengths, totalLengthM } = measurePath(route.path);
    return {
      spec,
      path: route.path,
      segmentLengths,
      totalLengthM,
      distanceM: 0,
      seq: baseSeq,
      finished: false,
      silentLogged: false,
      slowLogged: false,
      tieBreaker: rng ? rng() : 0,
    };
  });

  return {
    startTimeMs: startTime.getTime(),
    elapsedS: 0,
    trucks,
  };
}

/**
 * Advance the simulation by one tick (`tickSeconds`) and sequentially send pings.
 * @param {ReturnType<typeof createSimulationState>} simState
 * @param {{
 *   tickSeconds?: number,
 *   apiUrl: string,
 *   apiKey: string,
 *   recoverAfterS?: number | null,
 *   fetchImpl?: typeof fetch,
 *   maxRetries?: number,
 *   retryDelayMs?: number,
 *   sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>,
 *   signal?: AbortSignal,
 *   logger?: Pick<Console, "log" | "warn" | "error">,
 * }} options
 */
export async function stepSimulation(simState, options) {
  const tickSeconds = options.tickSeconds ?? 3;
  const recoverAfterS = options.recoverAfterS ?? null;
  const logger = options.logger ?? console;
  simState.elapsedS += tickSeconds;

  const recordedAt = new Date(simState.startTimeMs + simState.elapsedS * 1000).toISOString();
  const results = [];

  for (const truck of simState.trucks) {
    if (options.signal?.aborted) break;
    if (truck.finished) continue;
    if (simState.elapsedS < truck.spec.departAfterS) continue;

    let effectiveSpeedKmh = truck.spec.speedKmh;
    if (
      truck.spec.mockEdgeCase === "LATE_SLOW_0_4X_AT_T0_PLUS_60S" &&
      simState.elapsedS >= 60
    ) {
      effectiveSpeedKmh = Number((truck.spec.speedKmh * 0.4).toFixed(2));
      if (!truck.slowLogged) {
        truck.slowLogged = true;
        logger.log(
          `[sim] T+${simState.elapsedS}s ${truck.spec.truckId} (${truck.spec.shipmentId}) slowed to ${effectiveSpeedKmh} km/h`,
        );
      }
    }

    const stepMeters = (effectiveSpeedKmh * 1000 * tickSeconds) / 3600;
    truck.distanceM = Math.min(truck.totalLengthM, truck.distanceM + stepMeters);

    const pos = interpolateAlongPath(
      truck.path,
      truck.segmentLengths,
      truck.totalLengthM,
      truck.distanceM,
    );

    const isSilentEdgeCase =
      truck.spec.mockEdgeCase === "SILENT_AT_T0_PLUS_90S" &&
      simState.elapsedS >= 90 &&
      (recoverAfterS === null || simState.elapsedS < 90 + recoverAfterS);

    if (isSilentEdgeCase) {
      if (!truck.silentLogged) {
        truck.silentLogged = true;
        logger.log(
          `[sim] T+${simState.elapsedS}s ${truck.spec.truckId} (${truck.spec.shipmentId}) went SILENT (suppressing pings)`,
        );
      }
      if (pos.arrived) {
        truck.finished = true;
      }
      continue;
    }

    const payload = {
      ping_id: formatPingId(truck.spec.truckId, truck.seq),
      truck_id: truck.spec.truckId,
      lat: pos.lat,
      lng: pos.lng,
      speed_kmh: effectiveSpeedKmh,
      recorded_at: recordedAt,
    };
    truck.seq += 1;

    const outcome = await postPingWithRetry({
      apiUrl: options.apiUrl,
      apiKey: options.apiKey,
      payload,
      fetchImpl: options.fetchImpl,
      maxRetries: options.maxRetries,
      retryDelayMs: options.retryDelayMs,
      sleepFn: options.sleepFn,
      signal: options.signal,
      logger,
    });

    results.push({ truckId: truck.spec.truckId, payload, outcome });

    if (pos.arrived) {
      truck.finished = true;
      logger.log(
        `[sim] T+${simState.elapsedS}s ${truck.spec.truckId} (${truck.spec.shipmentId}) arrived at ${truck.spec.destinationName}`,
      );
    }
  }

  return results;
}

/**
 * Run the local simulator loop until all trucks finish or signal aborts.
 * @param {{
 *   apiUrl: string,
 *   apiKey: string,
 *   tickSeconds?: number,
 *   seed?: string | number,
 *   seqOffset?: number,
 *   recoverAfterS?: number | null,
 *   maxTicks?: number,
 *   fetchImpl?: typeof fetch,
 *   maxRetries?: number,
 *   retryDelayMs?: number,
 *   sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>,
 *   signal?: AbortSignal,
 *   logger?: Pick<Console, "log" | "warn" | "error">,
 * }} options
 */
export async function runSimulator(options) {
  const tickSeconds = options.tickSeconds ?? 3;
  const sleepFn = options.sleepFn ?? defaultSleep;
  const logger = options.logger ?? console;
  const simState = createSimulationState({
    seed: options.seed,
    seqOffset: options.seqOffset,
  });

  logger.log(
    `[sim] Starting local simulator -> ${options.apiUrl} (tick=${tickSeconds}s, trucks=${simState.trucks.length}, seed=${options.seed ?? "none"})`,
  );

  let tick = 0;
  while (!options.signal?.aborted) {
    tick += 1;
    await stepSimulation(simState, {
      ...options,
      tickSeconds,
      sleepFn,
      logger,
    });

    const allFinished = simState.trucks.every((t) => t.finished);
    if (allFinished || (options.maxTicks !== undefined && tick >= options.maxTicks)) {
      logger.log(`[sim] Completed after ${tick} ticks (elapsed=${simState.elapsedS}s).`);
      break;
    }

    await sleepFn(tickSeconds * 1000, options.signal);
  }

  return simState;
}
