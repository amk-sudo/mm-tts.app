import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { MIGRATIONS, statements } from "../src/schema.js";

const FILES = {
  "0001_auth": "migrations/0001_auth.sql",
  "0002_approval": "migrations/0002_approval.sql",
  "0003_payments": "migrations/0003_payments.sql",
  "0004_roles": "migrations/0004_roles.sql",
};

const normalize = (sql) =>
  sql
    .replace(/--.*$/gm, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

test("the embedded schema matches the wrangler migrations", () => {
  for (const migration of MIGRATIONS) {
    const path = new URL(`../${FILES[migration.id]}`, import.meta.url);
    const file = normalize(fs.readFileSync(path, "utf8"));
    const embedded = statements(migration.sql).map(normalize).join(";");
    assert.equal(embedded, statements(file).map(normalize).join(";"), migration.id);
  }
});

test("statements split on semicolons and drop blanks", () => {
  assert.deepEqual(statements("SELECT 1; SELECT 2 ;"), ["SELECT 1", "SELECT 2"]);
});
