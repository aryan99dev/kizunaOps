import type { GlossaryTerm } from "@/lib/types";

export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    canonical: "SSL Handshake",
    ja: "SSLハンドシェイク",
    aliases: ["SSLハンドシェイク"],
    category: "security",
    definition: "TLS negotiation sequence between client and terminating listener.",
    locked: true,
  },
  {
    canonical: "Connection Pool",
    ja: "コネクションプール",
    aliases: ["コネクションプール", "connection pool"],
    category: "data",
    definition: "Bounded set of reusable database or cache sockets.",
    locked: true,
  },
  {
    canonical: "Pod CrashLoopBackOff",
    ja: "Pod CrashLoopBackOff",
    aliases: ["CrashLoopBackOff"],
    category: "runtime",
    definition: "Kubernetes restart backoff after repeated container exits.",
    locked: true,
  },
  {
    canonical: "Failover",
    ja: "フェイルオーバー",
    aliases: ["フェイルオーバー", "failover"],
    category: "data",
    definition: "Promotion of a standby replica after primary loss.",
    locked: true,
  },
  {
    canonical: "504 Gateway Timeout",
    ja: "504 ゲートウェイタイムアウト",
    aliases: ["504 ゲートウェイタイムアウト", "504"],
    category: "network",
    definition: "Upstream did not answer within the gateway deadline.",
    locked: true,
  },
  {
    canonical: "p95 latency",
    ja: "p95レイテンシ",
    aliases: ["p95レイテンシ", "p95"],
    category: "observability",
    definition: "95th percentile response time across the sampling window.",
    locked: false,
  },
  {
    canonical: "circuit breaker",
    ja: "サーキットブレーカー",
    aliases: ["サーキットブレーカー"],
    category: "network",
    definition: "Failure isolation that stops retries when an upstream degrades.",
    locked: false,
  },
  {
    canonical: "replication lag",
    ja: "レプリケーション遅延",
    aliases: ["レプリケーション遅延"],
    category: "data",
    definition: "Delay between primary commit and standby apply.",
    locked: false,
  },
  {
    canonical: "token refresh",
    ja: "トークン更新",
    aliases: ["トークン更新", "token refresh"],
    category: "security",
    definition: "Exchange of a refresh token for a new access token.",
    locked: false,
  },
  {
    canonical: "dead-letter queue",
    ja: "デッドレターキュー",
    aliases: ["デッドレターキュー"],
    category: "runtime",
    definition: "Holding queue for messages that exhausted delivery attempts.",
    locked: false,
  },
  {
    canonical: "evicted_keys",
    ja: "evicted_keys",
    aliases: ["evicted_keys"],
    category: "observability",
    definition: "Redis counter incremented whenever a key is removed under maxmemory.",
    locked: false,
  },
  {
    canonical: "maxmemory",
    ja: "maxmemory",
    aliases: ["maxmemory"],
    category: "observability",
    definition: "Redis memory ceiling that triggers the eviction policy.",
    locked: false,
  },
];

export interface GlossaryMatch {
  term: GlossaryTerm;
  start: number;
  end: number;
  surface: string;
}

export interface TextSegment {
  type: "text" | "term";
  value: string;
  term?: GlossaryTerm;
}

export interface MaskedText {
  masked: string;
  tokens: Record<string, string>;
}

export interface DiffRow {
  index: number;
  en: string;
  ja: string;
  terms: GlossaryTerm[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SURFACE_INDEX: ReadonlyMap<string, GlossaryTerm> = (() => {
  const map = new Map<string, GlossaryTerm>();
  for (const term of GLOSSARY_TERMS) {
    for (const surface of [term.canonical, ...term.aliases]) {
      map.set(surface.toLowerCase(), term);
    }
  }
  return map;
})();

const SURFACES = [...SURFACE_INDEX.keys()].sort((a, b) => b.length - a.length);

// Latin terms need alphanumeric lookarounds so "Failover" does not match inside
// "Failovers2" or "p95" inside "p950"; Japanese surfaces use plain substring matching.
const MATCHER = new RegExp(
  SURFACES.map((surface) => (surface === "504" ? "504 Gateway Timeout" : escapeRegExp(surface))).join("|"),
  "gi",
);

const LATIN_BOUNDARY = /[A-Za-z0-9_]/;

export function findGlossaryMatches(text: string): GlossaryMatch[] {
  const hits: GlossaryMatch[] = [];
  for (const match of text.matchAll(MATCHER)) {
    const surface = match[0];
    const start = match.index ?? 0;
    const end = start + surface.length;
    const before = start > 0 ? text[start - 1] : "";
    const after = text[end] ?? "";
    const latinSurface = /^[A-Za-z0-9 _-]+$/.test(surface);
    if (latinSurface && ((before && LATIN_BOUNDARY.test(before)) || (after && LATIN_BOUNDARY.test(after)))) {
      continue;
    }
    const term = SURFACE_INDEX.get(surface.toLowerCase());
    if (!term) continue;
    const previous = hits[hits.length - 1];
    if (previous && start < previous.end) continue;
    hits.push({ term, start, end, surface });
  }
  return hits;
}

export function segmentGlossary(text: string): TextSegment[] {
  const matches = findGlossaryMatches(text);
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({ type: "text", value: text.slice(cursor, match.start) });
    }
    segments.push({ type: "term", value: match.surface, term: match.term });
    cursor = match.end;
  }
  if (cursor < text.length) segments.push({ type: "text", value: text.slice(cursor) });
  return segments;
}

const TOKEN_PATTERN = /\[\[TERM_(\d+)\]\]/g;

export function maskGlossary(text: string): MaskedText {
  const matches = findGlossaryMatches(text);
  const restored = new Map<number, string>();
  let masked = "";
  let cursor = 0;
  matches.forEach((match, index) => {
    masked += text.slice(cursor, match.start);
    masked += `[[TERM_${index}]]`;
    restored.set(index, match.surface);
    cursor = match.end;
  });
  masked += text.slice(cursor);
  return { masked, tokens: Object.fromEntries([...restored].map(([key, value]) => [String(key), value])) };
}

export function restoreGlossary(masked: string, tokens: Record<string, string>): string {
  return masked.replace(TOKEN_PATTERN, (_token, index: string) => tokens[index] ?? "");
}

export function countProtectedTerms(text: string): number {
  return findGlossaryMatches(text).filter((match) => match.term.locked).length;
}

export function verifyProtectedTerms(source: string, translation: string): string[] {
  const protectedMatches = findGlossaryMatches(source).filter((match) => match.term.locked);
  const haystack = translation.toLowerCase();
  const missing = new Set<string>();
  for (const match of protectedMatches) {
    const accepted = [match.term.canonical, match.term.ja, ...match.term.aliases].map((value) =>
      value.toLowerCase(),
    );
    if (!accepted.some((value) => haystack.includes(value))) missing.add(match.term.canonical);
  }
  return [...missing];
}

export function protectedTermCoverage(source: string, translation: string): number {
  const matches = findGlossaryMatches(source).filter((match) => match.term.locked);
  if (matches.length === 0) return 100;
  const missing = verifyProtectedTerms(source, translation).length;
  return Math.round(((matches.length - missing) / matches.length) * 1000) / 10;
}

function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let buffer = "";
  for (const char of text) {
    buffer += char;
    if (".!?。！？".includes(char)) {
      sentences.push(buffer.trim());
      buffer = "";
    }
  }
  if (buffer.trim().length > 0) sentences.push(buffer.trim());
  return sentences;
}

export function alignBilingual(english: string, japanese: string): DiffRow[] {
  const en = splitSentences(english);
  const ja = splitSentences(japanese);
  const total = Math.max(en.length, ja.length);
  return Array.from({ length: total }, (_, index) => {
    const enSentence = en[index] ?? "";
    const jaSentence = ja[index] ?? "";
    const terms = findGlossaryMatches(`${enSentence} ${jaSentence}`)
      .map((match) => match.term)
      .filter((term, position, all) => all.findIndex((entry) => entry.canonical === term.canonical) === position);
    return { index, en: enSentence, ja: jaSentence, terms };
  }).filter((row) => row.en.length > 0 || row.ja.length > 0);
}

export function glossaryTermsIn(text: string): GlossaryTerm[] {
  const found = findGlossaryMatches(text).map((match) => match.term);
  return found.filter(
    (term, index, all) => all.findIndex((entry) => entry.canonical === term.canonical) === index,
  );
}
