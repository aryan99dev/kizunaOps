import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const snapshot = await getSnapshot();
  return NextResponse.json(
    {
      metrics: snapshot.metrics,
      series: snapshot.telemetry,
      generatedAt: snapshot.generatedAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
