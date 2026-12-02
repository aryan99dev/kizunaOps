import { NextResponse, type NextRequest } from "next/server";
import { searchAudit } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const params = request.nextUrl.searchParams;
  const events = searchAudit(params.get("q") ?? "", params.get("kind") ?? "all");
  return NextResponse.json(
    { events, total: events.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}
