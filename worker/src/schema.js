const AUTH_SQL = `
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
`;

const APPROVAL_SQL = `
ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';

ALTER TABLE users ADD COLUMN telegram_username TEXT;

ALTER TABLE users ADD COLUMN last_seen_at INTEGER;

ALTER TABLE users ADD COLUMN approved_at INTEGER;

ALTER TABLE users ADD COLUMN approved_by TEXT;

CREATE INDEX IF NOT EXISTS users_status_idx ON users(status, created_at);
`;


const PAYMENT_SQL = `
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
`;

const ROLE_SQL = `
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';

CREATE INDEX IF NOT EXISTS users_role_idx ON users(role);
`;

// Mirrors migrations/*.sql so the Worker can bootstrap its own D1 when the
// deploying token has no D1 permission. Keep both in sync.
export const MIGRATIONS = [
  { id: "0001_auth", sql: AUTH_SQL },
  { id: "0002_approval", sql: APPROVAL_SQL },
  { id: "0003_payments", sql: PAYMENT_SQL },
  { id: "0004_roles", sql: ROLE_SQL },
];

export function statements(sql) {
  return String(sql)
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

export async function applySchema(env) {
  await env.TTS_DB.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)",
  );
  const { results } = await env.TTS_DB.prepare("SELECT id FROM schema_migrations").all();
  const done = new Set((results || []).map((row) => row.id));
  const applied = [];

  for (const migration of MIGRATIONS) {
    if (done.has(migration.id)) continue;
    for (const statement of statements(migration.sql)) {
      try {
        await env.TTS_DB.prepare(statement).run();
      } catch (error) {
        if (!/duplicate column name/i.test(String(error?.message || error))) throw error;
      }
    }
    await env.TTS_DB.prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)")
      .bind(migration.id, Math.floor(Date.now() / 1000))
      .run();
    applied.push(migration.id);
  }
  return applied;
}
