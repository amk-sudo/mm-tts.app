import { hashPassword, randomCode, randomToken, sha256Hex, uuid, verifyPassword } from "./crypto.js";
import { checkEmail, isValidFormat, normalizeEmail } from "./email-check.js";
import { sendVerificationCode } from "./mail.js";
import {
  MAIN_MENU,
  actionResultText,
  adminIds,
  answerCallback,
  approvalKeyboard,
  approvalMessage,
  editMessage,
  ensureCommands,
  ensureWebhook,
  formatSettings,
  formatStats,
  formatUserTable,
  helpText,
  isAdmin,
  listKeyboard,
  parseCallback,
  sendMessage,
  sendPhoto,
  tg,
  userKeyboard,
  webhookStatus,
  webhookUrl,
} from "./telegram.js";
import { findPlan, formatPaymentTable, payeeName, paymentCaption, paymentKeyboard, methodLabel, paymentPage, paymentResultText, plans, qrImage, payCss } from "./payment.js";
import { applySchema } from "./schema.js";
import { appJs, pageHtml, stylesCss } from "./ui.js";

const COOKIE = "rs_session";
const OAUTH_COOKIE = "rs_oauth";
const CODE_TTL_SEC = 600;
const CODE_MAX_ATTEMPTS = 5;
const SESSION_TTL_SEC = 60 * 60 * 24 * 30;

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function fail(code, message, status) {
  return json({ error: code, message }, status);
}

function html(body, extraHeaders = {}) {
  return new Response(body, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy":
        "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self'; base-uri 'none'; form-action 'self'",
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function readCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function sessionCookie(token, maxAge) {
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "";
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

async function rateLimit(env, key, limit, windowSec) {
  const bucket = `rl:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  const used = Number((await env.TTS_KV.get(bucket)) || 0);
  if (used >= limit) return false;
  await env.TTS_KV.put(bucket, String(used + 1), { expirationTtl: windowSec });
  return true;
}

async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return { ok: true, skipped: true };
  if (!token) return { ok: false, reason: "missing_token" };
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: form,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: Boolean(data.success), reason: (data["error-codes"] || []).join(",") };
}

export function isFreeAccess(row, now = Math.floor(Date.now() / 1000)) {
  if (!row) return false;
  if (row.role === "admin") return true;
  return Number(row.paid_until || 0) > now;
}

function publicUser(row) {
  const now = Math.floor(Date.now() / 1000);
  return {
    id: row.id,
    email: row.email,
    email_verified: Boolean(row.email_verified),
    provider: row.provider,
    display_name: row.display_name || null,
    status: row.status || "pending",
    role: row.role || "user",
    is_admin: row.role === "admin",
    paid_until: row.paid_until || null,
    free: isFreeAccess(row, now),
  };
}

async function touchUser(env, userId) {
  await env.TTS_DB.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?")
    .bind(Math.floor(Date.now() / 1000), userId)
    .run()
    .catch(() => {});
}

async function notifyAdminsNewUser(env, user) {
  const ids = adminIds(env);
  if (!ids.length) return;
  const text = approvalMessage(user);
  const keyboard = approvalKeyboard(user.id);
  await Promise.all(ids.map((id) => sendMessage(env, id, text, keyboard).catch(() => {})));
}

async function createSession(env, userId, request) {
  const token = randomToken(32);
  const id = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  await env.TTS_DB.prepare(
    "INSERT INTO sessions (id,user_id,created_at,expires_at,ip,user_agent) VALUES (?,?,?,?,?,?)",
  )
    .bind(id, userId, now, now + SESSION_TTL_SEC, clientIp(request), (request.headers.get("user-agent") || "").slice(0, 200))
    .run();
  return token;
}

async function currentUser(request, env) {
  const token = readCookie(request, COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await env.TTS_DB.prepare(
    `SELECT u.id, u.email, u.email_verified, u.provider, u.display_name, u.status,
            u.role, u.paid_until, u.telegram_username, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ?`,
  )
    .bind(id)
    .first();
  if (!row) return null;
  if (row.expires_at * 1000 < Date.now()) {
    await env.TTS_DB.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
    return null;
  }
  return row;
}

async function logEvent(env, ctx, kind, ok, userId, emailNorm, request) {
  ctx.waitUntil(
    env.TTS_DB.prepare(
      "INSERT INTO login_events (user_id,email_norm,kind,ok,ip,created_at) VALUES (?,?,?,?,?,?)",
    )
      .bind(userId || null, emailNorm || null, kind, ok ? 1 : 0, clientIp(request), Math.floor(Date.now() / 1000))
      .run()
      .catch(() => {}),
  );
}

async function issueCode(env, emailNorm) {
  const code = randomCode(6);
  const codeHash = await sha256Hex(`${code}:${emailNorm}`);
  const now = Math.floor(Date.now() / 1000);
  await env.TTS_DB.prepare(
    `INSERT INTO email_codes (email_norm,code_hash,attempts,expires_at,created_at) VALUES (?,?,0,?,?)
     ON CONFLICT(email_norm) DO UPDATE SET code_hash=excluded.code_hash, attempts=0,
       expires_at=excluded.expires_at, created_at=excluded.created_at`,
  )
    .bind(emailNorm, codeHash, now + CODE_TTL_SEC, now)
    .run();
  return code;
}

async function handleRegister(request, env, ctx) {
  const body = await readJson(request);
  const password = String(body.password || "");
  const ip = clientIp(request);

  const checked = await checkEmail(body.email, { requireGmail: env.REQUIRE_GMAIL === "1" });
  if (!checked.ok) {
    const messages = {
      invalid_format: "Email ပုံစံ မမှန်ပါ။",
      disposable_domain: "ယာယီ email (disposable) ကို ခွင့်မပြုပါ။",
      gmail_required: "Gmail (@gmail.com) လိပ်စာ ပဲ ခွင့်ပြုပါတယ်။",
      domain_no_mx: "ဒီ domain က email လက်မခံနိုင်ပါ (MX record မရှိ)။",
    };
    return fail(checked.reason, messages[checked.reason] || "Email မမှန်ပါ။", 400);
  }
  if (password.length < 8) {
    return fail("weak_password", "Password က အနည်းဆုံး ၈ လုံး ရှိရပါမယ်။", 400);
  }

  const captcha = await verifyTurnstile(env, body.turnstile, ip);
  if (!captcha.ok) return fail("captcha_failed", "Turnstile စစ်ဆေးမှု မအောင်မြင်ပါ။", 400);

  const email = checked.email;
  if (!(await rateLimit(env, `reg:ip:${ip}`, 10, 3600))) {
    return fail("rate_limited", "ခဏစောင့်ပြီး ပြန်စမ်းပါ။", 429);
  }
  if (!(await rateLimit(env, `reg:mail:${email}`, 5, 3600))) {
    return fail("rate_limited", "ဒီ email အတွက် တောင်းဆိုမှု များလွန်းနေပါတယ်။", 429);
  }

  const existing = await env.TTS_DB.prepare("SELECT * FROM users WHERE email_norm = ?").bind(email).first();
  const passwordHash = await hashPassword(password);
  const now = Math.floor(Date.now() / 1000);

  if (existing && existing.email_verified) {
    return fail("already_registered", "ဒီ email နဲ့ account ရှိပြီးသားပါ။ Sign in လုပ်ပါ။", 409);
  }

  if (existing) {
    await env.TTS_DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(passwordHash, existing.id).run();
  } else {
    await env.TTS_DB.prepare(
      "INSERT INTO users (id,email,email_norm,password_hash,provider,email_verified,created_at) VALUES (?,?,?,?, 'password', 0, ?)",
    )
      .bind(uuid(), email, email, passwordHash, now)
      .run();
  }

  const code = await issueCode(env, email);
  const delivery = await sendVerificationCode(env, email, code, CODE_TTL_SEC / 60);
  await logEvent(env, ctx, "register", true, null, email, request);

  if (!delivery.delivered && env.DEV_MODE !== "1") {
    return fail(
      "mail_unavailable",
      "ကုဒ် ပို့လို့ မရပါ (mail provider မသတ်မှတ်ရသေးပါ)။ နောက်မှ ပြန်စမ်းပါ။",
      503,
    );
  }

  return json({
    status: "pending_verification",
    email,
    message: "ကုဒ် ပို့ပြီးပါပြီ။ Inbox နဲ့ Spam ကို စစ်ပါ။",
    delivery: delivery.delivered ? "email" : delivery.reason,
    dev_code: delivery.delivered ? undefined : code,
  });
}

async function handleVerify(request, env, ctx) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code || "").trim();
  const ip = clientIp(request);

  if (!(await rateLimit(env, `ver:ip:${ip}`, 20, 900))) {
    return fail("rate_limited", "ခဏစောင့်ပြီး ပြန်စမ်းပါ။", 429);
  }

  const row = await env.TTS_DB.prepare("SELECT * FROM email_codes WHERE email_norm = ?").bind(email).first();
  if (!row) return fail("no_code", "ကုဒ် မတွေ့ပါ။ ပြန်ပို့ပါ။", 400);
  if (row.expires_at * 1000 < Date.now()) {
    return fail("code_expired", "ကုဒ် သက်တမ်း ကုန်ပါပြီ။ ပြန်ပို့ပါ။", 400);
  }
  if (row.attempts >= CODE_MAX_ATTEMPTS) {
    await env.TTS_DB.prepare("DELETE FROM email_codes WHERE email_norm = ?").bind(email).run();
    return fail("too_many_attempts", "ကြိုးစားမှု များလွန်းပါတယ်။ ကုဒ် အသစ် တောင်းပါ။", 429);
  }

  const expected = await sha256Hex(`${code}:${email}`);
  if (expected !== row.code_hash) {
    await env.TTS_DB.prepare("UPDATE email_codes SET attempts = attempts + 1 WHERE email_norm = ?").bind(email).run();
    await logEvent(env, ctx, "verify", false, null, email, request);
    return fail("bad_code", "ကုဒ် မမှန်ပါ။", 400);
  }

  const user = await env.TTS_DB.prepare("SELECT * FROM users WHERE email_norm = ?").bind(email).first();
  if (!user) return fail("no_user", "Account မတွေ့ပါ။ Register ပြန်လုပ်ပါ။", 404);

  const now = Math.floor(Date.now() / 1000);
  await env.TTS_DB.batch([
    env.TTS_DB.prepare("UPDATE users SET email_verified = 1, last_login_at = ? WHERE id = ?").bind(now, user.id),
    env.TTS_DB.prepare("DELETE FROM email_codes WHERE email_norm = ?").bind(email),
  ]);

  const token = await createSession(env, user.id, request);
  await touchUser(env, user.id);
  ctx.waitUntil(notifyAdminsNewUser(env, { ...user, email_verified: 1 }));
  await logEvent(env, ctx, "verify", true, user.id, email, request);
  return json(
    { status: "verified", user: publicUser({ ...user, email_verified: 1 }) },
    200,
    { "set-cookie": sessionCookie(token, SESSION_TTL_SEC) },
  );
}

async function handleResend(request, env, ctx) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const ip = clientIp(request);

  if (!(await rateLimit(env, `resend:${email}`, 3, 600))) {
    return fail("rate_limited", "ကုဒ် ပြန်တောင်းမှု များလွန်းပါတယ်။ ၁၀ မိနစ် စောင့်ပါ။", 429);
  }

  const user = await env.TTS_DB.prepare("SELECT * FROM users WHERE email_norm = ?").bind(email).first();
  if (!user) return fail("no_user", "Account မတွေ့ပါ။", 404);
  if (user.email_verified) return fail("already_verified", "ဒီ email က အတည်ပြုပြီးသားပါ။", 409);

  const code = await issueCode(env, email);
  const delivery = await sendVerificationCode(env, email, code, CODE_TTL_SEC / 60);
  if (!delivery.delivered && env.DEV_MODE !== "1") {
    return fail("mail_unavailable", "ကုဒ် ပို့လို့ မရပါ။", 503);
  }
  await logEvent(env, ctx, "resend", true, user.id, email, request);
  return json({
    status: "sent",
    delivery: delivery.delivered ? "email" : delivery.reason,
    dev_code: delivery.delivered ? undefined : code,
  });
}

async function handleLogin(request, env, ctx) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  const ip = clientIp(request);

  if (!(await rateLimit(env, `login:ip:${ip}`, 20, 900))) {
    return fail("rate_limited", "ခဏစောင့်ပြီး ပြန်စမ်းပါ။", 429);
  }
  if (!(await rateLimit(env, `login:mail:${email}`, 10, 900))) {
    return fail("rate_limited", "ကြိုးစားမှု များလွန်းပါတယ်။", 429);
  }

  const user = await env.TTS_DB.prepare("SELECT * FROM users WHERE email_norm = ?").bind(email).first();
  const ok = user ? await verifyPassword(password, user.password_hash) : false;
  if (!ok) {
    await logEvent(env, ctx, "login", false, user?.id, email, request);
    return fail("invalid_credentials", "Email သို့မဟုတ် password မမှန်ပါ။", 401);
  }
  if (!user.email_verified) {
    return fail("needs_verification", "Email အတည်ပြုရန် လိုအပ်ပါတယ်။ ကုဒ် ထည့်ပါ။", 403);
  }
  if (user.status === "pending") {
    return fail("pending_approval", "Admin အတည်ပြုချက် စောင့်နေပါသည်။", 403);
  }
  if (user.status === "rejected" || user.status === "deleted") {
    return fail("account_blocked", "ဒီ account ကို အသုံးပြုခွင့် မရှိတော့ပါ။", 403);
  }

  const now = Math.floor(Date.now() / 1000);
  await env.TTS_DB.prepare("UPDATE users SET last_login_at = ?, last_seen_at = ? WHERE id = ?")
    .bind(now, now, user.id)
    .run();
  const token = await createSession(env, user.id, request);
  await logEvent(env, ctx, "login", true, user.id, email, request);
  return json({ status: "ok", user: publicUser(user) }, 200, {
    "set-cookie": sessionCookie(token, SESSION_TTL_SEC),
  });
}

async function handleLogout(request, env) {
  const token = readCookie(request, COOKIE);
  if (token) {
    const id = await sha256Hex(token);
    await env.TTS_DB.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
  }
  return json({ status: "signed_out" }, 200, {
    "set-cookie": `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`,
  });
}

async function handleMe(request, env) {
  const user = await currentUser(request, env);
  if (!user) return fail("unauthenticated", "Sign in လုပ်ထားခြင်း မရှိပါ။", 401);
  await touchUser(env, user.id);
  return json({ user: publicUser(user) });
}

const LIST_TITLES = {
  users: "👥 Active Users",
  pending: "⏳ Pending",
  online: "🟢 Online (5 min)",
};

const PAGE_SIZE = 10;

function listFilter(kind, nowSec) {
  if (kind === "pending") return { where: "status = 'pending'", binds: [] };
  if (kind === "online") return { where: "last_seen_at > ?", binds: [nowSec - 300] };
  return { where: "status = 'active'", binds: [] };
}

async function listUsers(env, kind, page = 0, pageSize = PAGE_SIZE) {
  const now = Math.floor(Date.now() / 1000);
  const { where, binds } = listFilter(kind, now);
  const offset = Math.max(0, Number(page) || 0) * pageSize;
  const [rows, count] = await Promise.all([
    env.TTS_DB.prepare(`SELECT * FROM users WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .bind(...binds, pageSize, offset)
      .all(),
    env.TTS_DB.prepare(`SELECT COUNT(*) AS total FROM users WHERE ${where}`).bind(...binds).first(),
  ]);
  return { users: rows.results || [], total: count?.total || 0 };
}

async function renderList(env, kind, page = 0) {
  const current = Math.max(0, Number(page) || 0);
  const { users, total } = await listUsers(env, kind, current);
  const now = Math.floor(Date.now() / 1000);
  const table = formatUserTable(LIST_TITLES[kind] || "Users", users, now, current, PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const footer = total
    ? `\n<i>${total} ခု · ${current + 1}/${pages}</i>`
    : "";
  return { text: table + footer, keyboard: listKeyboard(kind, current, total, PAGE_SIZE) };
}

async function settingsText(env) {
  const db = await env.TTS_DB.prepare("SELECT 1 AS ok").first().then(() => true).catch(() => false);
  return formatSettings({
    db,
    mail: Boolean(env.RESEND_API_KEY),
    bot: Boolean(env.TELEGRAM_BOT_TOKEN || env.TELE_BOT_TOKEN),
    webhookSecret: Boolean(env.TELEGRAM_WEBHOOK_SECRET),
    admins: adminIds(env),
    requireGmail: env.REQUIRE_GMAIL === "1",
  });
}

async function statsText(env) {
  const row = await env.TTS_DB.prepare(
    `SELECT
       COUNT(*) AS total,
       SUM(CASE WHEN status = 'active'   THEN 1 ELSE 0 END) AS active,
       SUM(CASE WHEN status = 'pending'  THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
       SUM(CASE WHEN status = 'deleted'  THEN 1 ELSE 0 END) AS deleted,
       SUM(CASE WHEN last_seen_at > ? THEN 1 ELSE 0 END) AS online
     FROM users`,
  )
    .bind(Math.floor(Date.now() / 1000) - 300)
    .first();
  return formatStats(row || {});
}

async function applyAdminAction(env, action, userId, adminName) {
  const now = Math.floor(Date.now() / 1000);
  if (action === "accept") {
    await env.TTS_DB.prepare("UPDATE users SET status = 'active', approved_at = ?, approved_by = ? WHERE id = ?")
      .bind(now, adminName, userId)
      .run();
  } else {
    const status = action === "reject" ? "rejected" : "deleted";
    await env.TTS_DB.batch([
      env.TTS_DB.prepare("UPDATE users SET status = ?, approved_by = ? WHERE id = ?").bind(status, adminName, userId),
      env.TTS_DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
      env.TTS_DB.prepare("DELETE FROM email_codes WHERE email_norm = (SELECT email_norm FROM users WHERE id = ?)").bind(userId),
    ]);
  }
  return env.TTS_DB.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first();
}

// Telegram rejects edits that change nothing, so fall back to a fresh message
// and always toast the button so a tap never looks like a no-op.
async function editOrSend(env, chatId, messageId, text, keyboard) {
  if (messageId) {
    const edited = await editMessage(env, chatId, messageId, text, keyboard);
    if (edited?.ok || /not modified/i.test(edited?.description || "")) return edited;
  }
  return sendMessage(env, chatId, text, keyboard);
}

async function handleCallbackQuery(env, query) {
  const chatId = query.message?.chat?.id;
  const messageId = query.message?.message_id;
  const from = query.from || {};
  const adminName = from.username ? `@${from.username}` : String(from.id || "");

  if (!isAdmin(env, chatId)) {
    await answerCallback(env, query.id, "ခွင့်မပြုပါ");
    return;
  }

  const { namespace, action, id } = parseCallback(query.data);

  if (namespace === "menu") {
    if (["users", "pending", "online"].includes(action)) {
      await answerCallback(env, query.id, LIST_TITLES[action]);
      const view = await renderList(env, action, id);
      return editOrSend(env, chatId, messageId, view.text, view.keyboard);
    }
    if (action === "stats") {
      await answerCallback(env, query.id, "📊 Stats");
      return editOrSend(env, chatId, messageId, await statsText(env), MAIN_MENU);
    }
    if (action === "settings") {
      await answerCallback(env, query.id, "⚙️ Settings");
      return editOrSend(env, chatId, messageId, await settingsText(env), MAIN_MENU);
    }
    if (action === "payments") {
      await answerCallback(env, query.id, "💳 Payments");
      return editOrSend(env, chatId, messageId, formatPaymentTable("💳 Pending payments", await pendingPayments(env)), MAIN_MENU);
    }
    if (action === "help") {
      await answerCallback(env, query.id, "ℹ️ Help");
      return editOrSend(env, chatId, messageId, helpText(), MAIN_MENU);
    }
    await answerCallback(env, query.id, "Menu");
    return editOrSend(env, chatId, messageId, "<b>Myanmar TTS App admin</b>\n\nMenu ကို ရွေးပါ။", MAIN_MENU);
  }

  if (namespace === "act") {
    if (!["accept", "reject", "delete"].includes(action)) {
      await answerCallback(env, query.id, "Unknown action");
      return;
    }
    const updated = await applyAdminAction(env, action, id, adminName);
    if (!updated) {
      await answerCallback(env, query.id, "User မတွေ့ပါ");
      return;
    }
    const labels = { accept: "✅ လက်ခံပြီး", reject: "❌ ငြင်းပယ်ပြီး", delete: "🗑 ပျက်ဖျက်ပြီး" };
    await answerCallback(env, query.id, labels[action]);
    return editOrSend(env, chatId, messageId, actionResultText(action, updated, adminName), userKeyboard(id, updated.status));
  }

  if (namespace === "pay") {
    if (!["ok", "no"].includes(action)) {
      await answerCallback(env, query.id, "Unknown action");
      return;
    }
    const payment = await applyPaymentDecision(env, action, id, adminName);
    if (!payment) {
      await answerCallback(env, query.id, "Payment မတွေ့ပါ");
      return;
    }
    await answerCallback(env, query.id, action === "ok" ? "✅ အတည်ပြုပြီး" : "❌ ငြင်းပယ်ပြီး");
    return editOrSend(env, chatId, messageId, paymentResultText(action, payment, payment, adminName));
  }

  await answerCallback(env, query.id, "Unknown command");
}

async function processTelegramUpdate(env, update) {
  if (update.callback_query) return handleCallbackQuery(env, update.callback_query);

  const message = update.message || update.channel_post;
  if (!message) return;
  const chatId = message.chat?.id;
  const text = String(message.text || "").trim();
  const command = text.split(/\s+/)[0].replace(/@.*$/, "");

  if (!isAdmin(env, chatId)) {
    await sendMessage(env, chatId, "⛔ ဒီ bot ကို admin ပဲ သုံးနိုင်ပါတယ်။");
    return;
  }

  switch (command) {
    case "/start":
    case "/menu":
      return sendMessage(env, chatId, "<b>Myanmar TTS App admin</b>\n\nMenu ကို ရွေးပါ။", MAIN_MENU);
    case "/users":
    case "/pending":
    case "/online": {
      const kind = command.slice(1);
      const view = await renderList(env, kind, 0);
      return sendMessage(env, chatId, view.text, view.keyboard);
    }
    case "/stats":
      return sendMessage(env, chatId, await statsText(env), MAIN_MENU);
    case "/settings":
      return sendMessage(env, chatId, await settingsText(env), MAIN_MENU);
    case "/payments":
      return sendMessage(env, chatId, formatPaymentTable("💳 Pending payments", await pendingPayments(env)), MAIN_MENU);
    default:
      return sendMessage(env, chatId, helpText(), MAIN_MENU);
  }
}

async function handleTelegramWebhook(request, env, ctx) {
  if (env.TELEGRAM_WEBHOOK_SECRET) {
    const provided = request.headers.get("x-telegram-bot-api-secret-token") || "";
    if (provided !== env.TELEGRAM_WEBHOOK_SECRET) {
      return fail("forbidden", "Webhook secret မမှန်ပါ။", 403);
    }
  }
  const update = await readJson(request);
  ctx.waitUntil(processTelegramUpdate(env, update).catch(() => {}));
  return json({ ok: true });
}

function hasSecret(request, env) {
  const provided = request.headers.get("x-telegram-bot-api-secret-token") || "";
  return Boolean(env.TELEGRAM_WEBHOOK_SECRET) && provided === env.TELEGRAM_WEBHOOK_SECRET;
}

async function handleAdminBootstrap(request, env) {
  if (!env.TELEGRAM_WEBHOOK_SECRET || !hasSecret(request, env)) {
    return fail("forbidden", "Webhook secret မမှန်ပါ။", 403);
  }

  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (!isValidFormat(email)) return fail("bad_email", "Gmail လိပ်စာ မမှန်ပါ။", 400);
  if (password.length < 8) return fail("weak_password", "စကားဝှက် ၈ လုံး အနည်းဆုံး ထည့်ပါ။", 400);

  const now = Math.floor(Date.now() / 1000);
  const hash = await hashPassword(password);
  const existing = await env.TTS_DB.prepare("SELECT id FROM users WHERE email_norm = ?").bind(email).first();

  if (existing) {
    await env.TTS_DB.prepare(
      "UPDATE users SET password_hash = ?, role = 'admin', status = 'active', email_verified = 1, approved_at = COALESCE(approved_at, ?) WHERE id = ?",
    )
      .bind(hash, now, existing.id)
      .run();
    return json({ ok: true, created: false, user: { id: existing.id, email, role: "admin" } });
  }

  const id = uuid();
  await env.TTS_DB.prepare(
    "INSERT INTO users (id, email, email_norm, password_hash, provider, email_verified, status, role, created_at, last_seen_at, approved_at, approved_by) VALUES (?, ?, ?, ?, 'password', 1, 'active', 'admin', ?, ?, ?, 'bootstrap')",
  )
    .bind(id, email, email, hash, now, now, now)
    .run();
  return json({ ok: true, created: true, user: { id, email, role: "admin" } });
}

async function handleMigrate(request, env) {
  const probe = await env.TTS_DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'",
  )
    .first()
    .catch(() => null);
  if (probe && !hasSecret(request, env)) {
    return fail("forbidden", "Webhook secret မမှန်ပါ။", 403);
  }
  const applied = await applySchema(env);
  return json({ ok: true, applied });
}

async function handleTelegramTest(request, env) {
  if (env.TELEGRAM_WEBHOOK_SECRET && !hasSecret(request, env)) {
    return fail("forbidden", "Webhook secret မမှန်ပါ။", 403);
  }
  const ids = adminIds(env);
  if (!ids.length) return fail("no_admin", "TELEGRAM_CHAT_ID မသတ်မှတ်ရသေးပါ။", 400);

  const results = await Promise.all(
    ids.map(async (chatId) => ({
      chatId,
      sent: await sendMessage(env, chatId, "<b>Myanmar TTS App</b>\n\nMenu စမ်းသပ်မှု ✅", MAIN_MENU),
    })),
  );
  const commands = await tg(env, "getMyCommands", {});
  return json({
    admins: ids,
    commands: commands.ok ? commands.result.map((item) => `/${item.command}`) : commands.description,
    results,
  });
}

async function handleTelegramStatus(request, env) {
  const status = await webhookStatus(env);
  return json({ ...status, expected_url: webhookUrl(new URL(request.url).origin) });
}

async function handleTelegramSetup(request, env) {
  if (env.TELEGRAM_WEBHOOK_SECRET && !hasSecret(request, env)) {
    return fail("forbidden", "Webhook secret မမှန်ပါ။", 403);
  }
  const result = await ensureWebhook(env, new URL(request.url).origin);
  const commands = await ensureCommands(env);
  const status = await webhookStatus(env);
  return json({ setup: result, status }, result.ok ? 200 : 502);
}

async function userPayments(env, userId, limit = 10) {
  const { results } = await env.TTS_DB.prepare(
    "SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
  )
    .bind(userId, limit)
    .all();
  return results || [];
}

async function handlePayPage(request, env) {
  const user = await currentUser(request, env);
  if (!user) return new Response(null, { status: 302, headers: { location: "/" } });
  return html(
    paymentPage({
      user,
      planList: plans(env),
      payee: payeeName(env),
      qr: qrImage(env, new URL(request.url).origin),
      method: methodLabel(env),
      free: isFreeAccess(user),
      payments: await userPayments(env, user.id),
    }),
  );
}

function ttsUpstream(env) {
  const base = String(env.TTS_API_URL || "").replace(/\/+$/, "");
  if (!base) return null;
  return base;
}

function ttsHeaders(env) {
  const headers = { accept: "application/json" };
  if (env.TTS_API_KEY) headers["x-api-key"] = env.TTS_API_KEY;
  return headers;
}

async function handleTtsEngines(request, env) {
  const user = await currentUser(request, env);
  if (!user) return fail("unauthenticated", "Sign in လုပ်ပါ။", 401);

  const base = ttsUpstream(env);
  if (!base) return json({ configured: false, engines: [] });

  try {
    const res = await fetch(`${base}/v1/engines`, { headers: ttsHeaders(env) });
    if (!res.ok) return json({ configured: false, engines: [] });
    const data = await res.json();
    const engines = Array.isArray(data) ? data : data.engines || [];
    return json({ configured: true, engines });
  } catch {
    return json({ configured: false, engines: [] });
  }
}

async function handleTts(request, env) {
  const user = await currentUser(request, env);
  if (!user) return fail("unauthenticated", "Sign in လုပ်ပါ။", 401);

  const base = ttsUpstream(env);
  if (!base) return fail("tts_unavailable", "TTS ဆာဗာ မချိတ်ထားသေးပါ။", 503);

  const body = await readJson(request);
  const text = String(body.text || "").trim();
  if (!text) return fail("empty_text", "စာသား ထည့်ပါ။", 400);
  if (text.length > 2000) return fail("text_too_long", "စာသား ရှည်လွန်းပါတယ်။", 413);

  const payload = {
    text,
    engine: String(body.engine || "nara"),
    voice: String(body.voice || "shoon"),
  };

  let upstream;
  try {
    upstream = await fetch(`${base}/v1/synthesize`, {
      method: "POST",
      headers: { ...ttsHeaders(env), "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return fail("tts_unreachable", "TTS ဆာဗာ ချိတ်ဆက်မှု မအောင်မြင်ပါ။", 502);
  }

  if (!upstream.ok) {
    return fail("tts_failed", `TTS မအောင်မြင်ပါ (${upstream.status})။`, 502);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "content-type": upstream.headers.get("content-type") || "audio/wav",
      "cache-control": "no-store",
    },
  });
}

async function handlePaymentInfo(request, env) {
  const user = await currentUser(request, env);
  if (!user) return fail("unauthenticated", "Sign in လုပ်ပါ။", 401);
  return json({
    plans: plans(env),
    payee: payeeName(env),
    qr: qrImage(env, new URL(request.url).origin),
    method: methodLabel(env),
    user: publicUser(user),
    payments: await userPayments(env, user.id),
  });
}

async function notifyAdminsPayment(env, user, payment, origin) {
  const ids = adminIds(env);
  if (!ids.length) return;
  const caption = paymentCaption({ user, plan: payment.plan, payee: payeeName(env), method: methodLabel(env) });
  const keyboard = paymentKeyboard(payment.id);
  const photo = qrImage(env, origin);
  await Promise.all(
    ids.map((chatId) =>
      (photo
        ? sendPhoto(env, chatId, photo, caption, keyboard)
        : sendMessage(env, chatId, caption, keyboard)
      ).catch(() => {}),
    ),
  );
}

async function handlePaymentCreate(request, env, ctx) {
  const user = await currentUser(request, env);
  if (!user) return fail("unauthenticated", "Sign in လုပ်ပါ။", 401);

  const body = await readJson(request);
  const plan = findPlan(env, body.plan);
  if (!plan) return fail("bad_plan", "အစီအစဉ် မမှန်ပါ။", 400);

  const open = await env.TTS_DB.prepare(
    "SELECT id FROM payments WHERE user_id = ? AND status = 'pending' LIMIT 1",
  )
    .bind(user.id)
    .first();
  if (open) return fail("payment_pending", "အတည်ပြုချက် စောင့်နေတဲ့ တောင်းဆိုမှု ရှိပြီးသားပါ။", 409);

  const id = uuid();
  const now = Math.floor(Date.now() / 1000);
  await env.TTS_DB.prepare(
    "INSERT INTO payments (id, user_id, plan_id, months, amount, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)",
  )
    .bind(id, user.id, plan.id, plan.months || 1, plan.amount, now)
    .run();

  ctx.waitUntil(notifyAdminsPayment(env, user, { id, plan }, new URL(request.url).origin));
  return json({ ok: true, payment: { id, amount: plan.amount, plan: plan.id, status: "pending" } });
}

async function applyPaymentDecision(env, action, paymentId, adminName) {
  const now = Math.floor(Date.now() / 1000);
  const status = action === "ok" ? "confirmed" : "rejected";
  await env.TTS_DB.prepare("UPDATE payments SET status = ?, confirmed_at = ?, confirmed_by = ? WHERE id = ?")
    .bind(status, now, adminName, paymentId)
    .run();

  if (action === "ok") {
    const payment = await env.TTS_DB.prepare("SELECT * FROM payments WHERE id = ?").bind(paymentId).first();
    const user = await env.TTS_DB.prepare("SELECT paid_until FROM users WHERE id = ?").bind(payment.user_id).first();
    const base = Math.max(now, Number(user?.paid_until || 0));
    const until = base + Number(payment.months || 1) * 30 * 86400;
    await env.TTS_DB.prepare("UPDATE users SET paid_until = ? WHERE id = ?").bind(until, payment.user_id).run();
  }

  return env.TTS_DB.prepare(
    "SELECT p.*, u.email, u.telegram_username, u.display_name FROM payments p JOIN users u ON u.id = p.user_id WHERE p.id = ?",
  )
    .bind(paymentId)
    .first();
}

async function pendingPayments(env) {
  const { results } = await env.TTS_DB.prepare(
    "SELECT p.*, u.email FROM payments p JOIN users u ON u.id = p.user_id WHERE p.status = 'pending' ORDER BY p.created_at DESC LIMIT 20",
  ).all();
  return results || [];
}

async function handleGoogleStart(request, env) {
  if (!env.GOOGLE_CLIENT_ID) {
    return fail("google_disabled", "Google sign-in မဖွင့်ထားပါ။", 501);
  }
  const url = new URL(request.url);
  const state = randomToken(16);
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", `${url.origin}/auth/google/callback`);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: {
      location: authorize.toString(),
      "set-cookie": `${OAUTH_COOKIE}=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`,
      ...SECURITY_HEADERS,
    },
  });
}

async function handleGoogleCallback(request, env, ctx) {
  const url = new URL(request.url);
  const state = readCookie(request, OAUTH_COOKIE);
  if (!state || state !== url.searchParams.get("state")) {
    return fail("bad_state", "OAuth state မမှန်ပါ။", 400);
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: url.searchParams.get("code") || "",
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokens.access_token) return fail("google_token", "Google token မရပါ။", 400);

  const profile = await (
    await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { authorization: `Bearer ${tokens.access_token}` },
    })
  ).json();

  if (!profile.email || profile.email_verified === false) {
    return fail("google_unverified", "Google က ဒီ email ကို အတည်မပြုထားပါ။", 400);
  }

  const email = normalizeEmail(profile.email);
  const now = Math.floor(Date.now() / 1000);
  let user = await env.TTS_DB.prepare("SELECT * FROM users WHERE email_norm = ?").bind(email).first();
  if (user) {
    await env.TTS_DB.prepare(
      "UPDATE users SET email_verified = 1, provider = 'google', display_name = COALESCE(?, display_name), last_login_at = ? WHERE id = ?",
    )
      .bind(profile.name || null, now, user.id)
      .run();
  } else {
    const id = uuid();
    await env.TTS_DB.prepare(
      "INSERT INTO users (id,email,email_norm,password_hash,provider,email_verified,display_name,created_at,last_login_at) VALUES (?,?,?,NULL,'google',1,?,?,?)",
    )
      .bind(id, email, email, profile.name || null, now, now)
      .run();
    user = { id, email, email_norm: email, provider: "google", email_verified: 1, display_name: profile.name || null };
  }

  const token = await createSession(env, user.id, request);
  await logEvent(env, ctx, "google", true, user.id, email, request);
  return new Response(null, {
    status: 302,
    headers: {
      location: "/",
      "set-cookie": `${sessionCookie(token, SESSION_TTL_SEC)}, ${OAUTH_COOKIE}=; Path=/; Max-Age=0`,
      ...SECURITY_HEADERS,
    },
  });
}

async function handleHealth(env) {
  let db = false;
  try {
    const row = await env.TTS_DB.prepare("SELECT COUNT(*) AS n FROM users").first();
    db = row !== null;
  } catch {
    db = false;
  }
  return json({
    ok: true,
    db,
    mail: Boolean(env.RESEND_API_KEY),
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    turnstile: Boolean(env.TURNSTILE_SECRET),
    telegram: adminIds(env).length > 0,
    telegram_bot: Boolean(env.TELEGRAM_BOT_TOKEN || env.TELE_BOT_TOKEN),
    time: new Date().toISOString(),
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();

    try {
      if (method === "GET" && path === "/") return html(pageHtml());
      if (method === "GET" && path === "/styles.css") {
        return new Response(stylesCss, {
          headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=3600", ...SECURITY_HEADERS },
        });
      }
      if (method === "GET" && path === "/pay.css") {
        return new Response(payCss, {
          headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=3600", ...SECURITY_HEADERS },
        });
      }
      if (method === "GET" && path === "/app.js") {
        return new Response(appJs, {
          headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "public, max-age=3600", ...SECURITY_HEADERS },
        });
      }

      if (method === "GET" && path === "/api/health") return handleHealth(env);
      if (method === "POST" && path === "/api/auth/register") return handleRegister(request, env, ctx);
      if (method === "POST" && path === "/api/auth/verify") return handleVerify(request, env, ctx);
      if (method === "POST" && path === "/api/auth/resend") return handleResend(request, env, ctx);
      if (method === "POST" && path === "/api/auth/login") return handleLogin(request, env, ctx);
      if (method === "POST" && path === "/api/auth/logout") return handleLogout(request, env);
      if (method === "GET" && path === "/api/auth/me") return handleMe(request, env);
      if (method === "POST" && (path === "/webhook" || path === "/telegram/webhook")) {
        return handleTelegramWebhook(request, env, ctx);
      }
      if (method === "GET" && (path === "/webhook" || path === "/telegram/webhook")) {
        return json({ ok: true, endpoint: "telegram webhook", method: "POST" });
      }
      if (method === "GET" && path === "/pay") return handlePayPage(request, env);
      if (method === "GET" && path === "/api/tts/engines") return handleTtsEngines(request, env);
      if (method === "POST" && path === "/api/tts") return handleTts(request, env);
      if (method === "GET" && path === "/api/payment") return handlePaymentInfo(request, env);
      if (method === "POST" && path === "/api/payment") return handlePaymentCreate(request, env, ctx);
      if (method === "GET" && path === "/api/telegram/status") return handleTelegramStatus(request, env);
      if (method === "POST" && path === "/api/telegram/setup") return handleTelegramSetup(request, env);
      if (method === "POST" && path === "/api/telegram/test") return handleTelegramTest(request, env);
      if (method === "POST" && path === "/api/admin/migrate") return handleMigrate(request, env);
      if (method === "POST" && path === "/api/admin/bootstrap") return handleAdminBootstrap(request, env);
      if (method === "GET" && path === "/auth/google") return handleGoogleStart(request, env);
      if (method === "GET" && path === "/auth/google/callback") return handleGoogleCallback(request, env, ctx);

      return fail("not_found", "Route မတွေ့ပါ။", 404);
    } catch (error) {
      return fail("internal_error", String(error && error.message ? error.message : error), 500);
    }
  },
};
