-- Payment requests: a user picks a plan, pays via QR, an admin confirms.

CREATE TABLE IF NOT EXISTS payments (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id      TEXT NOT NULL,
  months       INTEGER NOT NULL DEFAULT 1,
  amount       INTEGER NOT NULL,
  currency     TEXT NOT NULL DEFAULT 'MMK',
  status       TEXT NOT NULL DEFAULT 'pending',
  created_at   INTEGER NOT NULL,
  confirmed_at INTEGER,
  confirmed_by TEXT
);

CREATE INDEX IF NOT EXISTS payments_user_idx ON payments(user_id, created_at);

CREATE INDEX IF NOT EXISTS payments_status_idx ON payments(status, created_at);

ALTER TABLE users ADD COLUMN paid_until INTEGER;
