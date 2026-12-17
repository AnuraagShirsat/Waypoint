import { NextResponse } from "next/server";
import { jsonError, listShipments } from "@/lib/db/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const shipments = await listShipments();
    return NextResponse.json({ shipments }, { status: 200 });
  } catch {
    return jsonError(500, "INTERNAL", "Could not load shipments");
  }
}
