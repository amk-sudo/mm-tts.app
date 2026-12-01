import assert from "node:assert/strict";
import test from "node:test";

import { hashPassword, randomCode, randomToken, sha256Hex, verifyPassword } from "../src/crypto.js";
import { checkEmail, isDisposable, isGmail, isValidFormat, normalizeEmail } from "../src/email-check.js";

test("password hashes verify and reject wrong input", async () => {
  const stored = await hashPassword("StrongPass123");
  assert.match(stored, /^pbkdf2\$100000\$/);
  assert.equal(await verifyPassword("StrongPass123", stored), true);
  assert.equal(await verifyPassword("strongpass123", stored), false);
  assert.equal(await verifyPassword("", stored), false);
  assert.equal(await verifyPassword("StrongPass123", null), false);
});

test("each password hash uses a fresh salt", async () => {
  const [a, b] = await Promise.all([hashPassword("same-password"), hashPassword("same-password")]);
  assert.notEqual(a, b);
});

test("codes and tokens are unpredictable", () => {
  const codes = new Set(Array.from({ length: 50 }, () => randomCode(6)));
  assert.ok(codes.size > 40);
  for (const code of codes) assert.match(code, /^\d{6}$/);

  const tokens = new Set(Array.from({ length: 50 }, () => randomToken(32)));
  assert.equal(tokens.size, 50);
  assert.equal([...tokens][0].length, 43);
});

test("session ids are deterministic digests", async () => {
  assert.equal(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("email normalisation and format checks", () => {
  assert.equal(normalizeEmail("  Aung@Gmail.COM "), "aung@gmail.com");
  assert.equal(isValidFormat("aung@gmail.com"), true);
  assert.equal(isValidFormat("aung@gmail"), false);
  assert.equal(isValidFormat("aung@@gmail.com"), false);
  assert.equal(isValidFormat("aung @gmail.com"), false);
  assert.equal(isGmail("aung@googlemail.com"), true);
  assert.equal(isGmail("aung@yahoo.com"), false);
  assert.equal(isDisposable("aung@mailinator.com"), true);
});

test("gmail addresses pass the MX check", async () => {
  const result = await checkEmail("tester.recap.2026@gmail.com");
  assert.equal(result.ok, true);
});

test("domains without mail records are rejected", async () => {
  const result = await checkEmail("nobody@thisdomaindoesnotexist12345.com");
  assert.equal(result.ok, false);
  assert.equal(result.reason, "domain_no_mx");
});

test("disposable domains and gmail-only mode are rejected early", async () => {
  assert.equal((await checkEmail("a@mailinator.com")).reason, "disposable_domain");
  assert.equal((await checkEmail("a@yahoo.com", { requireGmail: true })).reason, "gmail_required");
});
