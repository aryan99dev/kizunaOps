import { describe, expect, it } from "vitest";
import {
  alignBilingual,
  findGlossaryMatches,
  maskGlossary,
  protectedTermCoverage,
  restoreGlossary,
  verifyProtectedTerms,
} from "@/lib/glossary-engine";

const EN =
  "The Connection Pool drained during Failover while the SSL Handshake to the acquirer timed out with 504 Gateway Timeout.";
const JA =
  "Connection Pool は Failover 中に排出され、アクワイアラへの SSL Handshake は 504 Gateway Timeout でタイムアウトしました。";

describe("glossary matching", () => {
  it("matches locked infrastructure terms in English and Japanese", () => {
    const enTerms = findGlossaryMatches(EN).map((match) => match.term.canonical);
    expect(enTerms).toContain("Connection Pool");
    expect(enTerms).toContain("Failover");
    expect(enTerms).toContain("SSL Handshake");
    expect(enTerms).toContain("504 Gateway Timeout");

    const jaTerms = findGlossaryMatches("フェイルオーバーを実施し、SSLハンドシェイクを確認").map(
      (match) => match.term.canonical,
    );
    expect(jaTerms).toEqual(["SSL Handshake", "Failover"].sort((a, b) => (a === "Failover" ? -1 : 1)));
  });

  it("respects latin word boundaries so identifiers are not corrupted", () => {
    expect(findGlossaryMatches("FailoverNode p950")).toHaveLength(0);
    expect(findGlossaryMatches("the Failover succeeded").map((match) => match.term.canonical)).toEqual(["Failover"]);
  });

  it("masks and restores terms without losing surfaces", () => {
    const { masked, tokens } = maskGlossary(EN);
    expect(masked).not.toContain("Connection Pool");
    expect(masked).toMatch(/\[\[TERM_\d+\]\]/);
    expect(restoreGlossary(masked, tokens)).toBe(EN);
  });
});

describe("protected-term verification", () => {
  it("accepts a Japanese draft that keeps locked terms intact", () => {
    expect(verifyProtectedTerms(EN, JA)).toEqual([]);
    expect(protectedTermCoverage(EN, JA)).toBe(100);
  });

  it("flags locked terms dropped by translation", () => {
    const missing = verifyProtectedTerms(EN, "プールを排出し、タイムアウトを確認しました。");
    expect(missing).toContain("Connection Pool");
    expect(missing).toContain("Failover");
    expect(protectedTermCoverage(EN, "プールを排出しました。")).toBeLessThan(100);
  });

  it("treats unlocked terms as informational only", () => {
    expect(verifyProtectedTerms("p95 latency improved", "p95レイテンシが改善しました")).toEqual([]);
  });
});

describe("bilingual alignment", () => {
  it("pairs source and translated sentences and annotates shared terms", () => {
    const rows = alignBilingual(
      "Failover completed. Connection Pool recycled.",
      "Failoverが完了しました。Connection Poolを再構築しました。",
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]?.en).toContain("Failover");
    expect(rows[0]?.ja).toContain("Failover");
    expect(rows[1]?.terms.map((term) => term.canonical)).toContain("Connection Pool");
  });

  it("tolerates asymmetric sentence counts without dropping content", () => {
    const rows = alignBilingual("Confirmed. Replaying the DLQ now. ETA ten minutes.", "確認しました。");
    expect(rows).toHaveLength(3);
    expect(rows[2]?.en).toContain("ten minutes");
    expect(rows[2]?.ja).toBe("");
  });
});
