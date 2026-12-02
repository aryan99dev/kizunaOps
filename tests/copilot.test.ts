import { describe, expect, it } from "vitest";
import { analyzeIncident, generateBilingualDraft, selectRunbook } from "@/lib/copilot";
import { verifyProtectedTerms } from "@/lib/glossary-engine";
import { buildIncidents, buildRunbooks } from "@/lib/seed";

const NOW = new Date("2026-12-03T09:00:00.000Z").getTime();
const runbooks = buildRunbooks();
const incidents = buildIncidents(NOW);

describe("runbook retrieval", () => {
  it("routes a payment relay incident to the payments runbook", () => {
    const payment = incidents.find((incident) => incident.serviceId === "japan-payment-relay");
    expect(payment).toBeDefined();
    const runbook = selectRunbook(payment!, runbooks);
    expect(runbook.id).toBe("RB-PAY-01");
  });

  it("routes cache and database incidents to their own runbooks", () => {
    const cache = incidents.find((incident) => incident.serviceId === "redis-cache");
    const data = incidents.find((incident) => incident.serviceId === "postgres-primary");
    expect(selectRunbook(cache!, runbooks).id).toBe("RB-CACHE-03");
    expect(selectRunbook(data!, runbooks).id).toBe("RB-DATA-02");
  });

  it("ranks citations by relevance and returns executable remediation steps", () => {
    const payment = incidents.find((incident) => incident.serviceId === "japan-payment-relay")!;
    const analysis = analyzeIncident(payment, runbooks, NOW);

    expect(analysis.citations).toHaveLength(3);
    const scores = analysis.citations.map((citation) => citation.relevance);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    expect(analysis.citations[0]?.relevance).toBeGreaterThan(0.9);
    expect(analysis.steps.length).toBeGreaterThanOrEqual(3);
    expect(analysis.steps.every((step) => typeof step.command === "string")).toBe(true);
    expect(analysis.steps[0]?.command).toContain("japan-payment-relay");
    expect(analysis.confidence).toBeGreaterThan(0.9);
    expect(analysis.rootCauseJa.length).toBeGreaterThan(20);
  });
});

describe("bilingual resolution drafting", () => {
  it("preserves every locked glossary term in the Japanese draft", () => {
    const payment = incidents.find((incident) => incident.serviceId === "japan-payment-relay")!;
    const analysis = analyzeIncident(payment, runbooks, NOW);
    const draft = generateBilingualDraft(payment, analysis);

    expect(draft.bodyEn).toContain("Dear");
    expect(draft.bodyJa).toContain("いつもお世話になっております");
    expect(draft.subject).toContain(payment.code);
    expect(draft.subjectJa).toContain(payment.code);
    expect(draft.protectedTerms).toContain("Connection Pool");
    expect(verifyProtectedTerms(draft.bodyEn, draft.bodyJa)).toEqual([]);
  });

  it("keeps the draft grounded in the retrieved runbook", () => {
    const cache = incidents.find((incident) => incident.serviceId === "redis-cache")!;
    const analysis = analyzeIncident(cache, runbooks, NOW);
    const draft = generateBilingualDraft(cache, analysis);

    expect(analysis.citations[0]?.runbookId).toBe("RB-CACHE-03");
    expect(draft.bodyEn).toContain("RB-CACHE-03");
    expect(draft.bodyJa).toContain("RB-CACHE-03");
    expect(draft.bodyEn).toContain("evicted_keys");
  });
});
