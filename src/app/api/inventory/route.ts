import { NextResponse } from "next/server";
import { jsonError } from "@/lib/db/api";
import { listInventory } from "@/lib/db/inventory";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await listInventory();
    return NextResponse.json({ items }, { status: 200 });
  } catch {
    return jsonError(500, "INTERNAL", "Could not load inventory");
  }
}
