import { NextResponse, type NextRequest } from "next/server";
import { getSnapshot, listIncidents, type IncidentFilters } from "@/lib/store";
import type { IncidentStatus, Severity } from "@/lib/types";

export const dynamic = "force-dynamic";

const SEVERITIES: Severity[] = ["P1", "P2", "P3", "P4"];
const STATUSES: IncidentStatus[] = ["open", "mitigating", "monitoring", "resolved"];

export async function GET(request: NextRequest): Promise<NextResponse> {
  const params = request.nextUrl.searchParams;
  const severityParam = params.get("severity");
  const statusParam = params.get("status");

  const filters: IncidentFilters = {
    severity: SEVERITIES.find((value) => value === severityParam) ?? "all",
    status:
      statusParam === "active"
        ? "active"
        : (STATUSES.find((value) => value === statusParam) ?? "all"),
    serviceId: params.get("serviceId") ?? undefined,
    query: params.get("q") ?? undefined,
  };

  const snapshot = await getSnapshot();
  return NextResponse.json(
    {
      incidents: listIncidents(filters),
      metrics: snapshot.metrics,
      generatedAt: snapshot.generatedAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
