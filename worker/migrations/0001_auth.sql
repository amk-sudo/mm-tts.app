-- Users, sessions and email verification codes.
-- Apply with: wrangler d1 migrations apply TTS_DB --remote

CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  email          TEXT NOT NULL,
  email_norm     TEXT NOT NULL UNIQUE,
  password_hash  TEXT,
  provider       TEXT NOT NULL DEFAULT 'password',
  email_verified INTEGER NOT NULL DEFAULT 0,
  display_name   TEXT,
  created_at     INTEGER NOT NULL,
  last_login_at  INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip         TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS email_codes (
  email_norm TEXT PRIMARY KEY,
  code_hash  TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS login_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT,
  email_norm TEXT,
  kind       TEXT NOT NULL,
  ok         INTEGER NOT NULL,
  ip         TEXT,
  created_at INTEGER NOT NULL
);
