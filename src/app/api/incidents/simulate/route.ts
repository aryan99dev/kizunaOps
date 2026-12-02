import { NextResponse } from "next/server";
import { simulateIncident } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(): Promise<NextResponse> {
  try {
    const snapshot = await simulateIncident();
    return NextResponse.json(snapshot, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Simulation failed";
    return NextResponse.json({ error: detail }, { status: 500 });
  }
}
