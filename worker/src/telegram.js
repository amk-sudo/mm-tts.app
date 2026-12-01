const ONLINE_WINDOW_SEC = 300;
const LIST_LIMIT = 30;

const STATUS_LABEL = {
  active: "✅ active",
  pending: "⏳ pending",
  rejected: "❌ rejected",
  deleted: "🗑 deleted",
};

export function botToken(env) {
  return env.TELEGRAM_BOT_TOKEN || env.TELE_BOT_TOKEN || "";
}

export function adminIds(env) {
  const raw = env.TELEGRAM_ADMIN_IDS || env.TELEGRAM_CHAT_ID || "";
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export function isAdmin(env, chatId) {
  const ids = adminIds(env);
  return ids.length > 0 && ids.includes(String(chatId));
}

export async function tg(env, method, payload) {
  const token = botToken(env);
  if (!token) return { ok: false, error: "no_bot_token" };
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload || {}),
  });
  return response.json().catch(() => ({ ok: false, error: "bad_response" }));
}

export function sendMessage(env, chatId, text, keyboard) {
  return tg(env, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: keyboard } : {}),
  });
}

export function editMessage(env, chatId, messageId, text, keyboard) {
  return tg(env, "editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: keyboard } : {}),
  });
}

export function answerCallback(env, callbackId, text) {
  return tg(env, "answerCallbackQuery", { callback_query_id: callbackId, text });
}

export const MAIN_MENU = {
  inline_keyboard: [
    [
      { text: "👥 Active Users", callback_data: "menu:users" },
      { text: "⏳ Pending", callback_data: "menu:pending" },
    ],
    [
      { text: "📊 Stats", callback_data: "menu:stats" },
      { text: "ℹ️ Help", callback_data: "menu:help" },
    ],
  ],
};

export function approvalKeyboard(userId) {
  return {
    inline_keyboard: [
      [
        { text: "✅ လက်ခံ", callback_data: `act:accept:${userId}` },
        { text: "❌ ငြင်းပယ်", callback_data: `act:reject:${userId}` },
        { text: "🗑 ပျက်ဖျက်", callback_data: `act:delete:${userId}` },
      ],
    ],
  };
}

export function userKeyboard(userId, status) {
  const buttons = [];
  if (status !== "active") buttons.push({ text: "✅ လက်ခံ", callback_data: `act:accept:${userId}` });
  if (status !== "rejected") buttons.push({ text: "❌ ငြင်းပယ်", callback_data: `act:reject:${userId}` });
  buttons.push({ text: "🗑 ပျက်ဖျက်", callback_data: `act:delete:${userId}` });
  return { inline_keyboard: [buttons, [{ text: "◀️ Menu", callback_data: "menu:home" }]] };
}

export function parseCallback(data) {
  const [namespace = "", action = "", id = ""] = String(data || "").split(":");
  return { namespace, action, id };
}

export function presence(user, nowSec = Math.floor(Date.now() / 1000)) {
  const lastSeen = Number(user.last_seen_at || 0);
  return lastSeen && nowSec - lastSeen <= ONLINE_WINDOW_SEC ? "🟢" : "⚪";
}

export function displayName(user) {
  if (user.telegram_username) return `@${user.telegram_username}`;
  if (user.display_name) return user.display_name;
  return String(user.email || "").split("@")[0] || "unknown";
}

export function startDate(user) {
  const seconds = Number(user.created_at || 0);
  return seconds ? new Date(seconds * 1000).toISOString().slice(0, 10) : "—";
}

export function formatUserRow(index, user, nowSec) {
  return [
    `${index}. ${presence(user, nowSec)} ${displayName(user)}`,
    startDate(user),
    user.email,
    STATUS_LABEL[user.status] || user.status,
  ].join(" · ");
}

export function formatUserList(title, users, nowSec) {
  if (!users.length) return `<b>${title}</b>\n\n<i>စာရင်း မရှိပါ။</i>`;
  const lines = users.map((user, index) => formatUserRow(index + 1, user, nowSec));
  return [
    `<b>${title}</b>`,
    "<i>NO · 🟢 online / ⚪ offline · name · start · gmail · status</i>",
    "",
    ...lines,
  ].join("\n");
}

export function formatStats(counts) {
  return [
    "<b>📊 Recap Studio</b>",
    "",
    `👥 Active: <b>${counts.active || 0}</b>`,
    `⏳ Pending: <b>${counts.pending || 0}</b>`,
    `❌ Rejected: <b>${counts.rejected || 0}</b>`,
    `🗑 Deleted: <b>${counts.deleted || 0}</b>`,
    `🟢 Online (5 min): <b>${counts.online || 0}</b>`,
    `Σ Total: <b>${counts.total || 0}</b>`,
  ].join("\n");
}

export function helpText() {
  return [
    "<b>Recap Studio admin</b>",
    "",
    "/start — menu",
    "/users — active users",
    "/pending — အတည်ပြုချက် စောင့်နေသူများ",
    "/stats — အနှစ်ချုပ်",
    "",
    "Register တောင်းဆိုမှု တစ်ခု ဝင်လာတိုင်း ✅ / ❌ / 🗑 ခလုတ်တွေ ပါတဲ့ message ရောက်ပါမယ်။",
  ].join("\n");
}

export function approvalMessage(user) {
  return [
    "<b>🆕 Register တောင်းဆိုမှု</b>",
    "",
    `👤 ${displayName(user)}`,
    `📧 <code>${user.email}</code>`,
    `📅 ${startDate(user)}`,
    `🔖 ${STATUS_LABEL[user.status] || user.status}`,
    "",
    "လက်ခံ / ငြင်းပယ် / ပျက်ဖျက် ကို ရွေးပါ။",
  ].join("\n");
}

export function actionResultText(action, user, adminName) {
  const label = {
    accept: "✅ လက်ခံပြီး",
    reject: "❌ ငြင်းပယ်ပြီး",
    delete: "🗑 ပျက်ဖျက်ပြီး",
  }[action] || action;
  return [
    `<b>${label}</b>`,
    "",
    `👤 ${displayName(user)}`,
    `📧 <code>${user.email}</code>`,
    `📅 ${startDate(user)}`,
    `🔖 ${STATUS_LABEL[user.status] || user.status}`,
    adminName ? `\n<i>by ${adminName}</i>` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function listLimit() {
  return LIST_LIMIT;
}
