-- Admin approval workflow for registrations.
-- Apply with: wrangler d1 migrations apply TTS_DB --remote

ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE users ADD COLUMN telegram_username TEXT;
ALTER TABLE users ADD COLUMN last_seen_at INTEGER;
ALTER TABLE users ADD COLUMN approved_at INTEGER;
ALTER TABLE users ADD COLUMN approved_by TEXT;

CREATE INDEX IF NOT EXISTS users_status_idx ON users(status, created_at);
