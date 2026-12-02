import { NextResponse, type NextRequest } from "next/server";
import { getBilingualDraft, getCopilotAnalysis } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const incidentId = request.nextUrl.searchParams.get("incidentId");
  if (!incidentId) {
    return NextResponse.json({ error: "incidentId query parameter is required" }, { status: 400 });
  }
  try {
    const analysis = await getCopilotAnalysis(incidentId);
    return NextResponse.json(analysis, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Analysis unavailable";
    return NextResponse.json({ error: detail }, { status: 404 });
  }
}

interface DraftRequest {
  incidentId?: unknown;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: DraftRequest;
  try {
    body = (await request.json()) as DraftRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.incidentId !== "string" || body.incidentId.length === 0) {
    return NextResponse.json({ error: "incidentId is required" }, { status: 400 });
  }

  try {
    const draft = await getBilingualDraft(body.incidentId);
    return NextResponse.json(draft, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Draft unavailable";
    return NextResponse.json({ error: detail }, { status: 404 });
  }
}
