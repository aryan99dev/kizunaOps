CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL,
  kind TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_events_occurred_at_idx ON audit_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_target_idx ON audit_events (target);

CREATE TABLE IF NOT EXISTS runbook_embeddings (
  section_id TEXT PRIMARY KEY,
  runbook_id TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536)
);

CREATE INDEX IF NOT EXISTS runbook_embeddings_ivfflat_idx
  ON runbook_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 8);
