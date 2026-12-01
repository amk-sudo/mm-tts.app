import assert from "node:assert/strict";
import test from "node:test";

import {
  MAIN_MENU,
  approvalKeyboard,
  approvalMessage,
  formatSettings,
  formatStats,
  formatUserTable,
  listKeyboard,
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

function tableLines(text) {
  return text.split("<pre>")[1].replace("</pre>", "").split("\n");
}

test("the user list renders as a fixed-width table", () => {
  const text = formatUserTable("👥 Active Users", [user], NOW);
  assert.ok(text.startsWith("<b>👥 Active Users</b>\n<pre>"));
  const [header, divider, row] = tableLines(text);
  assert.match(header, /^# +User +Start +Gmail +Status$/);
  assert.match(divider, /^─+$/);
  assert.match(row, /^1 +@aung +\d{4}-\d{2}-\d{2} +aung@gmail\.com +🟢 pending$/);
});

test("the name and gmail columns line up with the header", () => {
  const [header, , row] = tableLines(formatUserTable("Users", [user], NOW));
  assert.equal(row.indexOf("@aung"), header.indexOf("User"));
  assert.equal(row.indexOf("aung@gmail.com"), header.indexOf("Gmail"));
  assert.equal(row.indexOf("2027-01-14"), header.indexOf("Start"));
});

test("table rows fall back to the email local part", () => {
  const anon = { ...user, telegram_username: null, display_name: null };
  const [header, , row] = tableLines(formatUserTable("Users", [anon], NOW));
  assert.equal(row.indexOf("aung "), header.indexOf("User"));
});

test("long addresses are clipped so the columns keep their width", () => {
  const long = { ...user, email: "a-very-long-address-that-overflows@gmail.com" };
  const [, , row] = tableLines(formatUserTable("Users", [long], NOW));
  assert.ok(row.includes("…"));
  assert.ok(!row.includes("overflows@gmail.com"));
});

test("empty lists say so instead of rendering a header only", () => {
  assert.match(formatUserTable("👥 Active Users", [], NOW), /စာရင်း မရှိပါ/);
});

test("pagination buttons appear only when there is another page", () => {
  const first = listKeyboard("users", 0, 25).inline_keyboard[0].map((b) => b.callback_data);
  assert.deepEqual(first, ["menu:home", "menu:users:1"]);

  const middle = listKeyboard("users", 1, 25).inline_keyboard[0].map((b) => b.callback_data);
  assert.deepEqual(middle, ["menu:users:0", "menu:home", "menu:users:2"]);

  const last = listKeyboard("users", 2, 25).inline_keyboard[0].map((b) => b.callback_data);
  assert.deepEqual(last, ["menu:users:1", "menu:home"]);

  const single = listKeyboard("users", 0, 4).inline_keyboard[0].map((b) => b.callback_data);
  assert.deepEqual(single, ["menu:home"]);
});

test("settings lists each switch", () => {
  const text = formatSettings({ db: true, mail: false, bot: true, webhookSecret: false, admins: ["1"], requireGmail: true });
  assert.match(text, /✅  D1 database/);
  assert.match(text, /❌  Mail provider/);
  assert.match(text, /✅  Admin chat ids: 1/);
  assert.match(text, /Gmail only: on/);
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

test("the main menu exposes the six admin views", () => {
  const data = MAIN_MENU.inline_keyboard.flat().map((button) => button.callback_data);
  assert.deepEqual(data, [
    "menu:users",
    "menu:pending",
    "menu:online",
    "menu:stats",
    "menu:settings",
    "menu:help",
  ]);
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
  assert.equal(webhookUrl("https://tts.example.workers.dev"), "https://tts.example.workers.dev/webhook");
  assert.equal(webhookUrl("https://tts.example.workers.dev/"), "https://tts.example.workers.dev/webhook");
  assert.equal(webhookUrl(""), "/webhook");
});

test("registration is skipped only when the url already matches", () => {
  assert.equal(shouldRegister("https://a.workers.dev/webhook", "https://a.workers.dev/webhook"), false);
  assert.equal(shouldRegister("", "https://a.workers.dev/webhook"), true);
  assert.equal(shouldRegister("https://old.workers.dev/webhook", "https://new.workers.dev/webhook"), true);
});
