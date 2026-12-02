import { describe, expect, it } from "vitest";
import { computeSlaState, formatCountdown, resolutionMinutes, slaDeadline } from "@/lib/sla";
import type { Incident } from "@/lib/types";

const NOW = new Date("2026-12-03T09:00:00.000Z").getTime();

function incident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: "inc-test",
    code: "KZO-9900",
    title: "Settlement latency breach",
    titleJa: "決済レイテンシ超過",
    severity: "P1",
    status: "open",
    serviceId: "japan-payment-relay",
    serviceName: "Japan Payment Relay",
    reporter: "株式会社ミナト商事",
    assignee: "佐藤 美咲",
    createdAt: new Date(NOW - 10 * 60_000).toISOString(),
    slaTargetMinutes: 15,
    resolvedAt: null,
    endpoint: "/settlement/v3/authorize",
    summary: "Upstream saturation",
    summaryJa: "上流の飽和",
    tags: ["payments"],
    simulated: false,
    ...overrides,
  };
}

describe("sleep timer math", () => {
  it("formats a countdown as hh:mm:ss", () => {
    expect(formatCountdown(892_000)).toBe("00:14:52");
    expect(formatCountdown(3_600_000 + 61_000)).toBe("01:01:01");
    expect(formatCountdown(0)).toBe("00:00:00");
  });

  it("places the deadline exactly at target minutes after creation", () => {
    const deadline = slaDeadline("2026-12-03T09:00:00.000Z", 15).getTime();
    expect(deadline - new Date("2026-12-03T09:00:00.000Z").getTime()).toBe(15 * 60_000);
  });

  it("warns when the SLA window is a third remaining", () => {
    const state = computeSlaState(incident(), NOW);
    expect(state.remainingMs).toBe(5 * 60_000);
    expect(state.urgency).toBe("warning");
    expect(state.breached).toBe(false);
    expect(state.label).toBe("00:05:00");
  });

  it("escalates to critical inside the final 15 percent", () => {
    const state = computeSlaState(incident({ createdAt: new Date(NOW - 14 * 60_000).toISOString() }), NOW);
    expect(state.urgency).toBe("critical");
    expect(state.label).toBe("00:01:00");
  });

  it("marks a breached open incident and prefixes the overrun", () => {
    const state = computeSlaState(incident({ createdAt: new Date(NOW - 18 * 60_000).toISOString() }), NOW);
    expect(state.breached).toBe(true);
    expect(state.urgency).toBe("breached");
    expect(state.label).toBe("+00:03:00");
  });

  it("reports met and breached resolutions against the deadline", () => {
    const met = computeSlaState(
      incident({
        status: "resolved",
        resolvedAt: new Date(NOW - 5 * 60_000).toISOString(),
      }),
      NOW,
    );
    expect(met.urgency).toBe("met");
    expect(met.breached).toBe(false);

    const late = computeSlaState(
      incident({
        status: "resolved",
        resolvedAt: new Date(NOW + 10 * 60_000).toISOString(),
      }),
      NOW,
    );
    expect(late.urgency).toBe("breached");
    expect(late.label).toBe("Breached");
  });

  it("computes resolution duration in minutes", () => {
    const resolved = incident({
      status: "resolved",
      resolvedAt: new Date(NOW + 25 * 60_000).toISOString(),
    });
    expect(resolutionMinutes(resolved)).toBe(35);
  });
});
