import assert from "node:assert/strict";
import test from "node:test";

import {
  MAIN_MENU,
  approvalKeyboard,
  approvalMessage,
  formatStats,
  formatUserList,
  formatUserRow,
  isAdmin,
  parseCallback,
  presence,
  shouldRegister,
  userKeyboard,
  webhookUrl,
} from "../src/telegram.js";

const NOW = 1_800_000_000;

const user = {
  id: "u-1",
  email: "aung@gmail.com",
  status: "pending",
  created_at: NOW - 86_400,
  last_seen_at: NOW - 60,
  telegram_username: "aung",
};

test("presence shows online inside the five minute window", () => {
  assert.equal(presence(user, NOW), "🟢");
  assert.equal(presence({ last_seen_at: NOW - 301 }, NOW), "⚪");
  assert.equal(presence({ last_seen_at: 0 }, NOW), "⚪");
});

test("a user row carries number, name, start date, gmail and status", () => {
  const row = formatUserRow(1, user, NOW);
  assert.match(row, /^1\. 🟢/);
  assert.match(row, /@aung/);
  assert.match(row, /\d{4}-\d{2}-\d{2}/);
  assert.match(row, /aung@gmail\.com/);
  assert.match(row, /pending/);
});

test("a row falls back to the email local part when there is no username", () => {
  const row = formatUserRow(2, { ...user, telegram_username: null, display_name: null }, NOW);
  assert.match(row, /2\. 🟢 aung · /);
});

test("empty lists say so instead of rendering a header only", () => {
  assert.match(formatUserList("👥 Active Users", [], NOW), /စာရင်း မရှိပါ/);
  assert.match(formatUserList("👥 Active Users", [user], NOW), /aung@gmail\.com/);
});

test("stats render every bucket", () => {
  const text = formatStats({ total: 9, active: 4, pending: 2, rejected: 1, deleted: 2, online: 3 });
  for (const fragment of ["Active: <b>4</b>", "Pending: <b>2</b>", "Online (5 min): <b>3</b>", "Total: <b>9</b>"]) {
    assert.ok(text.includes(fragment), fragment);
  }
});

test("approval keyboards carry accept, reject and delete actions", () => {
  const actions = approvalKeyboard("u-1").inline_keyboard[0].map((button) => button.callback_data);
  assert.deepEqual(actions, ["act:accept:u-1", "act:reject:u-1", "act:delete:u-1"]);

  const active = userKeyboard("u-1", "active").inline_keyboard[0].map((button) => button.callback_data);
  assert.ok(!active.includes("act:accept:u-1"));
  assert.ok(active.includes("act:reject:u-1"));
  assert.ok(active.includes("act:delete:u-1"));
});

test("the main menu exposes the four admin views", () => {
  const data = MAIN_MENU.inline_keyboard.flat().map((button) => button.callback_data);
  assert.deepEqual(data, ["menu:users", "menu:pending", "menu:stats", "menu:help"]);
});

test("callback data parses into namespace, action and id", () => {
  assert.deepEqual(parseCallback("act:accept:u-1"), { namespace: "act", action: "accept", id: "u-1" });
  assert.deepEqual(parseCallback("menu:users"), { namespace: "menu", action: "users", id: "" });
});

test("only configured chat ids are treated as admins", () => {
  const env = { TELEGRAM_CHAT_ID: "111, 222" };
  assert.equal(isAdmin(env, 111), true);
  assert.equal(isAdmin(env, 222), true);
  assert.equal(isAdmin(env, 333), false);
  assert.equal(isAdmin({}, 111), false);
  assert.equal(isAdmin({ TELEGRAM_ADMIN_IDS: "4711" }, "4711"), true);
});

test("the approval message names the applicant", () => {
  const text = approvalMessage(user);
  assert.match(text, /Register တောင်းဆိုမှု/);
  assert.match(text, /aung@gmail\.com/);
});

test("the webhook url is built from the worker origin", () => {
  assert.equal(webhookUrl("https://tts.example.workers.dev"), "https://tts.example.workers.dev/telegram/webhook");
  assert.equal(webhookUrl("https://tts.example.workers.dev/"), "https://tts.example.workers.dev/telegram/webhook");
  assert.equal(webhookUrl(""), "/telegram/webhook");
});

test("registration is skipped only when the url already matches", () => {
  assert.equal(shouldRegister("https://a.workers.dev/telegram/webhook", "https://a.workers.dev/telegram/webhook"), false);
  assert.equal(shouldRegister("", "https://a.workers.dev/telegram/webhook"), true);
  assert.equal(shouldRegister("https://old.workers.dev/telegram/webhook", "https://new.workers.dev/telegram/webhook"), true);
});
