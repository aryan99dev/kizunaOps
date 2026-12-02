import { describe, expect, it } from "vitest";
import { INCIDENT_SCENARIOS, runSimulation } from "@/lib/incident-simulator";
import { buildIncidents, buildServices } from "@/lib/seed";
import type { Incident } from "@/lib/types";

const NOW = new Date("2026-12-03T09:00:00.000Z").getTime();

function simulated(count: number): Incident[] {
  const base = buildIncidents(NOW);
  return base.map((incident, index) => ({
    ...incident,
    simulated: index < count,
  }));
}

describe("incident simulation", () => {
  it("degrades the payment relay, cascades to the gateway and auto-creates a P1", () => {
    const result = runSimulation({ services: buildServices(), incidents: buildIncidents(NOW), now: NOW });

    expect(result.incident.code).toBe("KZO-2482");
    expect(result.incident.severity).toBe("P1");
    expect(result.incident.slaTargetMinutes).toBe(15);
    expect(result.incident.simulated).toBe(true);
    expect(result.incident.status).toBe("open");

    const relay = result.services.find((service) => service.id === "japan-payment-relay");
    const gateway = result.services.find((service) => service.id === "api-gateway");
    expect(relay?.status).toBe("critical");
    expect(relay?.latencyMs).toBe(1180);
    expect(gateway?.status).toBe("critical");

    expect(result.message.incidentId).toBe(result.incident.id);
    expect(result.message.bodyJa).toContain("504 Gateway Timeout");
    expect(result.audit.map((event) => event.action)).toEqual([
      "simulation.triggered",
      "incident.created",
    ]);
  });

  it("cycles to the next failure mode after a simulated incident exists", () => {
    const result = runSimulation({ services: buildServices(), incidents: simulated(1), now: NOW });
    expect(result.scenario.id).toBe(INCIDENT_SCENARIOS[1]?.id);
    expect(result.incident.serviceId).toBe("api-gateway");
    expect(result.incident.code).toBe("KZO-2482");
  });

  it("continues incrementing ticket numbers beyond the seed corpus", () => {
    const incidents = [
      ...buildIncidents(NOW),
      {
        ...buildIncidents(NOW)[0]!,
        id: "inc-2490",
        code: "KZO-2490",
      },
    ];
    const result = runSimulation({ services: buildServices(), incidents, now: NOW });
    expect(result.incident.code).toBe("KZO-2491");
  });

  it("keeps an audit trail entry for every injected fault", () => {
    const result = runSimulation({ services: buildServices(), incidents: simulated(2), now: NOW });
    expect(result.audit[0]?.kind).toBe("simulation");
    expect(result.audit[0]?.detail).toContain(result.scenario.id);
    expect(result.audit[1]?.target).toBe(result.incident.code);
  });
});
