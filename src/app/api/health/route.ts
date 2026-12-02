import { NextResponse } from "next/server";
import { ensurePersistence } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const persistence = await ensurePersistence();
  return NextResponse.json({
    status: "ok",
    service: "kizunaops",
    persistence,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
