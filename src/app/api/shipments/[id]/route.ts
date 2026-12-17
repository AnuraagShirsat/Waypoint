import { NextResponse } from "next/server";
import { getShipmentDetail, jsonError } from "@/lib/db/api";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const shipment = await getShipmentDetail(id);
    if (!shipment) {
      return jsonError(404, "SHIPMENT_NOT_FOUND", `No shipment with id ${id}`);
    }
    return NextResponse.json({ shipment }, { status: 200 });
  } catch {
    return jsonError(500, "INTERNAL", "Could not load shipment");
  }
}
