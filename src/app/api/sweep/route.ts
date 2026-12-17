import { NextResponse } from "next/server";
import { jsonError, requireApiKey, runSweep } from "@/lib/db/api";

export async function POST(request: Request) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const result = await runSweep();
    return NextResponse.json(result, { status: 200 });
  } catch {
    return jsonError(500, "INTERNAL", "Could not run sweep");
  }
}
