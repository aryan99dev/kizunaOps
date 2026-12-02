import type { Pool } from "pg";
import type { AuditEvent, PersistenceMode } from "@/lib/types";

let pool: Pool | null = null;
let initialization: Promise<PersistenceMode> | null = null;
let reportedMode: PersistenceMode = "memory";
let failureLogged = false;

async function initialize(): Promise<PersistenceMode> {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) return "memory";

  try {
    const { Pool: PgPool } = await import("pg");
    const candidate = new PgPool({
      connectionString,
      max: 4,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 2_000,
    });
    await candidate.query(`
      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        occurred_at TIMESTAMPTZ NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        detail TEXT NOT NULL,
        kind TEXT NOT NULL
      )
    `);
    pool = candidate;
    reportedMode = "postgres";
    console.info("[kizuna] audit mirror attached to PostgreSQL");
    return reportedMode;
  } catch (error) {
    if (!failureLogged) {
      failureLogged = true;
      console.warn("[kizuna] PostgreSQL unavailable, continuing with in-memory state", error);
    }
    return "memory";
  }
}

export function ensurePersistence(): Promise<PersistenceMode> {
  initialization ??= initialize();
  return initialization;
}

export function persistenceMode(): PersistenceMode {
  return reportedMode;
}

export async function mirrorAudit(event: AuditEvent): Promise<void> {
  if (!pool) return;
  try {
    await pool.query(
      `INSERT INTO audit_events (id, occurred_at, actor, action, target, detail, kind)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO NOTHING`,
      [event.id, event.at, event.actor, event.action, event.target, event.detail, event.kind],
    );
  } catch (error) {
    console.warn("[kizuna] audit mirror write failed; staying in memory", error);
    reportedMode = "memory";
    await pool.end().catch(() => undefined);
    pool = null;
  }
}

export async function closePersistence(): Promise<void> {
  if (!pool) return;
  await pool.end().catch(() => undefined);
  pool = null;
  reportedMode = "memory";
  initialization = null;
}
