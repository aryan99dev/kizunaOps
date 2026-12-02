import { beforeEach, describe, expect, it } from "vitest";
import { getSnapshot, resetStore, resolveIncident, simulateIncident } from "@/lib/store";

beforeEach(() => {
  resetStore();
});

describe("incident ledger", () => {
  it("auto-creates a P1 at the head of the queue and degrades the relay", async () => {
    const before = await getSnapshot();
    const next = await simulateIncident();

    expect(next.incidents.length).toBe(before.incidents.length + 1);
    expect(next.incidents[0]?.severity).toBe("P1");
    expect(next.incidents[0]?.simulated).toBe(true);
    expect(next.incidents[0]?.status).toBe("open");
    expect(next.metrics.p1Open).toBeGreaterThanOrEqual(1);
    expect(next.persistence).toBe("memory");

    const relay = next.services.find((service) => service.id === "japan-payment-relay");
    expect(relay?.status).toBe("critical");

    expect(next.audit[0]?.action).toBe("incident.created");
    expect(next.messages.some((message) => message.incidentId === next.incidents[0]?.id)).toBe(true);
  });

  it("resolves an incident, restores the service and appends an immutable audit event", async () => {
    const simulated = await simulateIncident();
    const created = simulated.incidents[0]!;
    const resolved = await resolveIncident(created.id, "佐藤 美咲");

    const target = resolved.incidents.find((incident) => incident.id === created.id);
    expect(target?.status).toBe("resolved");
    expect(target?.resolvedAt).not.toBeNull();

    const relay = resolved.services.find((service) => service.id === created.serviceId);
    expect(relay?.status).toBe("healthy");

    expect(resolved.audit[0]?.action).toBe("incident.resolved");
    expect(resolved.audit[0]?.target).toBe(created.code);
    expect(resolved.audit.length).toBeGreaterThan(simulated.audit.length);
  });

  it("leaves unrelated services untouched during resolution", async () => {
    const simulated = await simulateIncident();
    const gatewayAfterSimulation = simulated.services.find((service) => service.id === "api-gateway");
    const resolved = await resolveIncident(simulated.incidents[0]!.id, "佐藤 美咲");
    const gatewayAfterResolution = resolved.services.find((service) => service.id === "api-gateway");

    expect(gatewayAfterResolution?.status).toBe(gatewayAfterSimulation?.status);
  });
});
