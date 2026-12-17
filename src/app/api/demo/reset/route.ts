import { NextResponse } from "next/server";
import { jsonError, requireApiKey } from "@/lib/db/api";
import { resetDemoData } from "@/lib/db/reset";

export async function POST(request: Request) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const result = await resetDemoData();
    return NextResponse.json(
      {
        reset: result.reset,
        shipments: result.shipments,
        trucks: result.trucks,
        routes: result.routes,
        reset_at: result.reset_at,
      },
      { status: 200 },
    );
  } catch {
    return jsonError(500, "RESET_FAILED", "Seed upsert failed");
  }
}
