/**
 * Waypoint Local Truck Simulator (Checkpoint 1)
 *
 * Runs as a local Node.js process (never as a serverless function) and writes
 * only via POST /api/pings with x-api-key. Reads routes and scripted events
 * from src/lib/db/seed-core.mjs (MOCK demo scenario).
 *
 * Run:
 *   npm run simulate
 *   node scripts/simulator/index.mjs [flags]
 *
 * Flags:
 *   --url <url>             Target base URL (default: WAYPOINT_API_URL or http://localhost:3000)
 *   --tick <seconds>        Tick interval in seconds (default: SIM_TICK_SECONDS or 3)
 *   --seed <value>          Deterministic seed value (default: SIM_SEED if set)
 *   --recover-after <sec>   Seconds after T0+90s before TRK-07 resumes (default: INCIDENT_RECOVER_AFTER_S, unset = no recovery)
 *   --seq-offset <n>        Starting ping sequence offset (default: 0)
 *   --max-ticks <n>         Stop after N ticks (optional, useful for smoke runs)
 *   --help                  Print usage and exit
 *
 * Required env:
 *   WAYPOINT_API_KEY        Shared secret sent as x-api-key header
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runSimulator } from "./engine.mjs";

function loadLocalEnv() {
  for (const name of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), name);
    if (!existsSync(filePath)) continue;
    const content = readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--help" || token === "-h") {
      args.help = true;
      continue;
    }
    if (token === "--no-reset") {
      args["no-reset"] = true;
      continue;
    }
    if (token.startsWith("--") && i + 1 < argv.length) {
      const key = token.slice(2);
      args[key] = argv[++i];
    }
  }
  return args;
}

function printHelp() {
  console.log(
    [
      "Usage: npm run simulate -- [flags]",
      "  --url <url>             Base URL (default: WAYPOINT_API_URL or http://localhost:3000)",
      "  --tick <seconds>        Tick interval (default: SIM_TICK_SECONDS or 3)",
      "  --seed <value>          Deterministic seed (default: SIM_SEED)",
      "  --recover-after <sec>   TRK-07 recovery delay after silence (default: INCIDENT_RECOVER_AFTER_S)",
      "  --seq-offset <n>        Starting ping sequence number (default: 0)",
      "  --max-ticks <n>         Stop after N ticks",
    ].join("\n"),
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  loadLocalEnv();

  const apiUrl = args.url ?? process.env.WAYPOINT_API_URL ?? "http://localhost:3000";
  const apiKey = process.env.WAYPOINT_API_KEY;
  if (!apiKey) {
    throw new Error("Missing WAYPOINT_API_KEY in environment (.env.local or shell)");
  }

  const tickSeconds = Number(args.tick ?? process.env.SIM_TICK_SECONDS ?? 3);
  if (!Number.isFinite(tickSeconds) || tickSeconds <= 0) {
    throw new Error(`Invalid tickSeconds: ${tickSeconds}`);
  }

  const rawRecover = args["recover-after"] ?? process.env.INCIDENT_RECOVER_AFTER_S;
  const recoverAfterS =
    rawRecover !== undefined && rawRecover !== "" ? Number(rawRecover) : null;
  if (recoverAfterS !== null && (!Number.isFinite(recoverAfterS) || recoverAfterS < 0)) {
    throw new Error(`Invalid recoverAfterS: ${rawRecover}`);
  }

  const seqOffset = args["seq-offset"] !== undefined ? Number(args["seq-offset"]) : 0;
  const maxTicks = args["max-ticks"] !== undefined ? Number(args["max-ticks"]) : undefined;
  const seed = args.seed ?? process.env.SIM_SEED;

  const controller = new AbortController();
  const stop = (sig) => {
    console.log(`[sim] Received ${sig}, stopping cleanly...`);
    controller.abort();
  };
  process.on("SIGINT", () => stop("SIGINT"));
  process.on("SIGTERM", () => stop("SIGTERM"));

  const baseUrl = apiUrl.replace(/\/+$/, "");

  if (!args["no-reset"]) {
    const resetRes = await fetch(`${baseUrl}/api/demo/reset`, {
      method: "POST",
      headers: { "x-api-key": apiKey },
      signal: controller.signal,
    });
    if (!resetRes.ok) {
      const body = await resetRes.text().catch(() => "");
      throw new Error(`Demo reset failed (HTTP ${resetRes.status}): ${body}`);
    }
    console.log("[sim] Demo reset complete (promised times anchored to now).");
  }

  const sweepSeconds = Number(process.env.SWEEP_INTERVAL_SECONDS ?? 5);
  const sweepMs =
    Number.isFinite(sweepSeconds) && sweepSeconds > 0
      ? sweepSeconds * 1000
      : 5000;
  const sweepTimer = setInterval(() => {
    if (controller.signal.aborted) return;
    void fetch(`${baseUrl}/api/sweep`, {
      method: "POST",
      headers: { "x-api-key": apiKey },
      signal: controller.signal,
    }).catch(() => {});
  }, sweepMs);

  try {
    await runSimulator({
      apiUrl,
      apiKey,
      tickSeconds,
      seed,
      seqOffset,
      recoverAfterS,
      maxTicks,
      signal: controller.signal,
    });
  } finally {
    clearInterval(sweepTimer);
  }
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
