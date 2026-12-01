const ONLINE_WINDOW_SEC = 300;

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
  const data = await response.json().catch(() => ({ ok: false, error: "bad_response" }));
  if (!data.ok) console.error(`telegram ${method} failed`, response.status, JSON.stringify(data).slice(0, 300));
  return data;
}

export const BOT_COMMANDS = [
  { command: "start", description: "Menu ဖွင့်" },
  { command: "users", description: "Active users" },
  { command: "pending", description: "အတည်ပြုချက် စောင့်နေသူများ" },
  { command: "online", description: "Online users" },
  { command: "stats", description: "အနှစ်ချုပ်" },
  { command: "payments", description: "ငွေပေးချေမှုများ" },
  { command: "settings", description: "စနစ် အခြေအနေ" },
  { command: "help", description: "အကူအညီ" },
];

// Fills the "/" list and adds the ☰ Menu button next to the message box.
export async function ensureCommands(env) {
  const [commands, menu] = await Promise.all([
    tg(env, "setMyCommands", { commands: BOT_COMMANDS }),
    tg(env, "setChatMenuButton", { menu_button: { type: "commands" } }),
  ]);
  return { ok: commands.ok && menu.ok, commands, menu };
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

export function sendPhoto(env, chatId, photo, caption, keyboard) {
  return tg(env, "sendPhoto", {
    chat_id: chatId,
    photo,
    caption,
    parse_mode: "HTML",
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
      { text: "🟢 Online", callback_data: "menu:online" },
      { text: "📊 Stats", callback_data: "menu:stats" },
    ],
    [
      { text: "💳 Payments", callback_data: "menu:payments" },
      { text: "⚙️ Settings", callback_data: "menu:settings" },
    ],
    [{ text: "ℹ️ Help", callback_data: "menu:help" }],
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

export function webhookUrl(origin) {
  return `${String(origin || "").replace(/\/+$/, "")}/webhook`;
}

/**
 * Registers the Worker's own /webhook with Telegram. Only POST /api/telegram/setup
 * calls this; the result is cached in KV for a day.
 */
export function webhookStamp(target, secret) {
  return `${target}#${secret ? "1" : "0"}`;
}

export async function ensureWebhook(env, origin) {
  const token = botToken(env);
  if (!token) return { ok: false, reason: "no_bot_token" };

  const target = webhookUrl(origin);
  const cacheKey = "tg:webhook:url";
  const stamp = webhookStamp(target, env.TELEGRAM_WEBHOOK_SECRET);

  // The stamp also covers the secret, so adding or rotating it re-registers.
  if ((await env.TTS_KV.get(cacheKey)) === stamp) {
    return { ok: true, url: target, cached: true };
  }

  const payload = { url: target, allowed_updates: ["message", "callback_query"] };
  if (env.TELEGRAM_WEBHOOK_SECRET) payload.secret_token = env.TELEGRAM_WEBHOOK_SECRET;
  const result = await tg(env, "setWebhook", payload);
  if (!result.ok) {
    return { ok: false, reason: result.description || "set_webhook_failed", url: target };
  }
  await env.TTS_KV.put(cacheKey, stamp, { expirationTtl: 86400 });
  return { ok: true, url: target, registered: true };
}

export async function webhookStatus(env) {
  const token = botToken(env);
  if (!token) return { ok: false, reason: "no_bot_token" };
  const [info, me] = await Promise.all([tg(env, "getWebhookInfo", {}), tg(env, "getMe", {})]);
  if (!info.ok) return { ok: false, reason: info.description || "get_webhook_info_failed" };
  const result = info.result || {};
  return {
    ok: true,
    bot: me.ok ? { id: me.result.id, username: me.result.username } : null,
    url: result.url || "",
    pending_updates: result.pending_update_count || 0,
    last_error: result.last_error_message || null,
    last_error_at: result.last_error_date ? new Date(result.last_error_date * 1000).toISOString() : null,
    has_secret: Boolean(env.TELEGRAM_WEBHOOK_SECRET),
  };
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

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function cell(value, width) {
  const text = String(value ?? "");
  const clipped = text.length > width ? `${text.slice(0, Math.max(0, width - 1))}…` : text;
  return clipped.padEnd(width, " ");
}

export const COLUMNS = { index: 3, user: 16, start: 10, email: 26 };

export function formatUserTable(title, users, nowSec, page = 0, pageSize = 10) {
  if (!users.length) return `<b>${title}</b>\n\n<i>စာရင်း မရှိပါ။</i>`;

  const header = [
    cell("#", COLUMNS.index),
    cell("User", COLUMNS.user),
    cell("Start", COLUMNS.start),
    cell("Gmail", COLUMNS.email),
    "Status",
  ]
    .join(" ")
    .trimEnd();

  const rows = users.map((user, index) =>
    [
      cell(page * pageSize + index + 1, COLUMNS.index),
      cell(displayName(user), COLUMNS.user),
      cell(startDate(user), COLUMNS.start),
      cell(user.email, COLUMNS.email),
      `${presence(user, nowSec)} ${user.role === "admin" ? "admin" : user.status || "pending"}`,
    ]
      .join(" ")
      .trimEnd(),
  );

  const width = Math.max(header.length, ...rows.map((row) => row.length));
  const body = [header, "─".repeat(width), ...rows].join("\n");
  return `<b>${title}</b>\n<pre>${escapeHtml(body)}</pre>`;
}

export function listKeyboard(kind, page, total, pageSize = 10) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const nav = [];
  if (page > 0) nav.push({ text: "◀ ရှေ့", callback_data: `menu:${kind}:${page - 1}` });
  nav.push({ text: `${page + 1}/${pages}`, callback_data: "menu:home" });
  if (page + 1 < pages) nav.push({ text: "နောက် ▶", callback_data: `menu:${kind}:${page + 1}` });
  return { inline_keyboard: [nav, [{ text: "◀️ Menu", callback_data: "menu:home" }]] };
}

export function formatSettings({ db, mail, webhookSecret, admins, requireGmail, bot }) {
  const mark = (ok) => (ok ? "✅" : "❌");
  return [
    "<b>⚙️ Settings</b>",
    "",
    `<pre>${escapeHtml(
      [
        `${mark(db)}  D1 database`,
        `${mark(mail)}  Mail provider (RESEND_API_KEY)`,
        `${mark(bot)}  Bot token`,
        `${mark(webhookSecret)}  Webhook secret`,
        `${mark(admins.length > 0)}  Admin chat ids: ${admins.join(", ") || "—"}`,
        `${mark(true)}  Gmail only: ${requireGmail ? "on" : "off"}`,
      ].join("\n"),
    )}</pre>`,
  ].join("\n");
}

export function formatStats(counts) {
  return [
    "<b>📊 Myanmar TTS App</b>",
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
    "<b>Myanmar TTS App admin</b>",
    "",
    "/start — menu",
    "/users — active users",
    "/pending — အတည်ပြုချက်စောင့်နေသူများ",
    "/online — ၅ မိနစ်အတွင်း ဝင်ထားသူများ",
    "/stats — အနှစ်ချုပ်",
    "/settings — စနစ် အခြေအနေ",
    "/payments — ငွေပေးချေမှု တောင်းဆိုချက်များ",
    "",
    "အသုံးပြုသူများ <code>/pay</code> စာမျက်နှာမှာ QR scan ပြီး ငွေလွှဲနိုင်ပါတယ်။",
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
