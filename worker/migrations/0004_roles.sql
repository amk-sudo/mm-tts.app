-- Roles: admins use the app for free and skip the payment flow.

ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';

CREATE INDEX IF NOT EXISTS users_role_idx ON users(role);
