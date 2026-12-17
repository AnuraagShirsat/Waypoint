import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/db/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const serverTime = new Date().toISOString();
  const ok = await checkDatabaseHealth();

  if (!ok) {
    return NextResponse.json(
      { status: "degraded", db: "error", server_time: serverTime },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { status: "ok", db: "ok", server_time: serverTime },
    { status: 200 },
  );
}
