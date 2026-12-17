import { NextResponse } from "next/server";
import { ingestPing, jsonError, requireApiKey } from "@/lib/db/api";
import { PingInput } from "@/types";

const MAX_FUTURE_SKEW_MS = 60_000;

export async function POST(request: Request) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, "VALIDATION_ERROR", "Invalid ping", [
      { path: [], message: "Request body must be valid JSON" },
    ]);
  }

  const parsed = PingInput.safeParse(rawBody);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      path: issue.path,
      message: issue.message,
    }));
    return jsonError(400, "VALIDATION_ERROR", "Invalid ping", details);
  }

  const now = new Date();
  const recordedAtMs = Date.parse(parsed.data.recorded_at);
  if (recordedAtMs - now.getTime() > MAX_FUTURE_SKEW_MS) {
    return jsonError(400, "VALIDATION_ERROR", "Invalid ping", [
      {
        path: ["recorded_at"],
        message: "recorded_at cannot be more than 60 seconds in the future",
      },
    ]);
  }

  try {
    const result = await ingestPing(parsed.data, { now });
    if (result.kind === "truck_not_found") {
      return jsonError(404, "TRUCK_NOT_FOUND", `Unknown truck ${result.truck_id}`);
    }

    return NextResponse.json(
      {
        accepted: result.accepted,
        duplicate: result.duplicate,
        shipment_id: result.shipment_id,
        status: result.status,
        eta_at: result.eta_at,
      },
      { status: 200 },
    );
  } catch {
    return jsonError(500, "INTERNAL", "Could not process ping");
  }
}
