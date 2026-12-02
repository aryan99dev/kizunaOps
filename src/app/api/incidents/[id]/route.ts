import { NextResponse, type NextRequest } from "next/server";
import { messagesFor, resolveIncident, updateIncidentStatus } from "@/lib/store";
import type { IncidentStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES: IncidentStatus[] = ["open", "mitigating", "monitoring", "resolved"];

interface IncidentPatchBody {
  status?: unknown;
  actor?: unknown;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const messages = messagesFor(id);
  if (messages.length === 0) {
    return NextResponse.json({ error: `Incident ${id} not found` }, { status: 404 });
  }
  return NextResponse.json({ incidentId: id, messages }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  let body: IncidentPatchBody;
  try {
    body = (await request.json()) as IncidentPatchBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const status = ALLOWED_STATUSES.find((value) => value === body.status);
  if (!status) {
    return NextResponse.json(
      { error: `status must be one of ${ALLOWED_STATUSES.join(", ")}` },
      { status: 422 },
    );
  }

  const actor = typeof body.actor === "string" && body.actor.trim().length > 0 ? body.actor.trim() : "佐藤 美咲";

  try {
    const snapshot = status === "resolved" ? await resolveIncident(id, actor) : await updateIncidentStatus(id, status, actor);
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json({ error: detail }, { status: 404 });
  }
}
