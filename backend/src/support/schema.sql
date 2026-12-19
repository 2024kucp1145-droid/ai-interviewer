CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  receipt_hash TEXT NOT NULL UNIQUE,
  audience TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Open','In progress','Resolved')),
  assignee TEXT,
  thread TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS support_updated ON support_tickets(updated_at DESC);
CREATE TABLE IF NOT EXISTS support_subscriptions (
  ticket_id TEXT PRIMARY KEY REFERENCES support_tickets(id) ON DELETE CASCADE,
  address TEXT NOT NULL,
  proof TEXT,
  expires BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
