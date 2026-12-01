const DEFAULT_AMOUNT = 5000;

const DEFAULT_PLANS = [{ id: "std", label: "KPay", months: 1, amount: DEFAULT_AMOUNT }];

export function plans(env) {
  if (env.PAYMENT_PLANS) {
    try {
      const parsed = JSON.parse(env.PAYMENT_PLANS);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch {
      /* fall through to defaults */
    }
  }
  if (env.PAYMENT_AMOUNT) {
    return [
      {
        id: "std",
        label: methodLabel(env),
        months: Number(env.PAYMENT_MONTHS || 1),
        amount: Number(env.PAYMENT_AMOUNT),
      },
    ];
  }
  return DEFAULT_PLANS;
}

export function methodLabel(env) {
  return env.PAYMENT_METHOD || "KPay";
}

export function findPlan(env, id) {
  return plans(env).find((plan) => plan.id === id) || null;
}

export function payeeName(env) {
  return env.PAYMENT_NAME || "U AUNG MYO KYAW";
}

export const DEFAULT_QR_PATH = "/payment/kpay/kpay.png";

export function qrImage(env, origin = "") {
  if (env.PAYMENT_QR_URL) return toAbsolute(env.PAYMENT_QR_URL, origin);
  if (env.PAYMENT_QR_DATA) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=420x420&data=${encodeURIComponent(env.PAYMENT_QR_DATA)}`;
  }
  return toAbsolute(DEFAULT_QR_PATH, origin);
}

function toAbsolute(url, origin) {
  if (!origin || /^https?:/i.test(url)) return url;
  return new URL(url, origin).toString();
}

export function money(amount, currency = "MMK") {
  return `${Number(amount || 0).toLocaleString("en-US")} ${currency}`;
}

export function paymentCaption({ user, plan, payee, method = "KPay" }) {
  return [
    "<b>💳 ငွေပေးချေမှု တောင်းဆိုချက်</b>",
    "",
    `<pre>Username : ${escapeHtml(userName(user))}
Gmail    : ${escapeHtml(user.email)}
ပမာဏ     : ${escapeHtml(money(plan.amount))}
နည်းလမ်း   : ${escapeHtml(method)}</pre>`,
    "",
    `လက်ခံသူ — <b>${escapeHtml(payee)}</b>`,
    "QR ကို scan ပြီး ငွေလွှဲပါ။ လွှဲပြီးရင် ✅ နှိပ်ပါ။",
  ].join("\n");
}

export function paymentKeyboard(paymentId) {
  return {
    inline_keyboard: [
      [
        { text: "✅ အတည်ပြု", callback_data: `pay:ok:${paymentId}` },
        { text: "❌ ငြင်းပယ်", callback_data: `pay:no:${paymentId}` },
      ],
    ],
  };
}

export function paymentResultText(action, payment, user, adminName) {
  const label = action === "ok" ? "✅ အတည်ပြုပြီး" : "❌ ငြင်းပယ်ပြီး";
  return [
    `<b>${label}</b>`,
    "",
    `<pre>Username : ${escapeHtml(userName(user))}
Gmail    : ${escapeHtml(user.email)}
ပမာဏ     : ${escapeHtml(money(payment.amount))}
အခြေအနေ   : ${payment.status}</pre>`,
    adminName ? `<i>by ${escapeHtml(adminName)}</i>` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatPaymentRow(index, payment) {
  const date = new Date(Number(payment.created_at || 0) * 1000).toISOString().slice(0, 10);
  return [
    String(index).padStart(2, " "),
    String(payment.email || "").padEnd(26, " ").slice(0, 26),
    money(payment.amount).padStart(12, " "),
    date,
    payment.status,
  ].join(" ");
}

export function formatPaymentTable(title, payments) {
  if (!payments.length) return `<b>${title}</b>\n\n<i>တောင်းဆိုမှု မရှိပါ။</i>`;
  const header = ["#", "Gmail".padEnd(26, " "), "ပမာဏ".padStart(12, " "), "Date      ", "Status"].join(" ");
  const rows = payments.map((payment, index) => formatPaymentRow(index + 1, payment));
  return `<b>${title}</b>\n<pre>${escapeHtml([header, "─".repeat(header.length), ...rows].join("\n"))}</pre>`;
}

export function userName(user) {
  if (user?.telegram_username) return `@${user.telegram_username}`;
  if (user?.display_name) return user.display_name;
  return String(user?.email || "").split("@")[0];
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

import { icon } from "./icons.js";

export const payCss = `
:root{--bg:#0b0713;--panel:#150f22;--line:#2a1f3d;--text:#f3edff;--muted:#a294c4;--accent:#a78bfa;--ok:#34d399}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:radial-gradient(1200px 600px at 50% -10%,#241a3a,var(--bg));color:var(--text);
font:15px/1.6 system-ui,"Noto Sans Myanmar",sans-serif;min-height:100dvh;
padding:max(20px,env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom))}
.wrap{max-width:520px;margin:0 auto}
.icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:12px;
background:linear-gradient(135deg,#7c3aed,#22d3ee);color:#fff;flex:0 0 auto;box-shadow:0 8px 20px rgba(124,58,237,.35)}
.icon svg{width:19px;height:19px}
.h{display:flex;align-items:center;gap:12px;margin:0 0 6px}
.h h1{margin:0}
h1{font-size:20px;margin:0 0 4px;line-height:1.3}
.lead{color:var(--muted);font-size:13px;margin:0 0 18px;line-height:1.65}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;margin-bottom:14px}
.qr{display:block;width:100%;max-width:280px;height:auto;margin:0 auto 14px;border-radius:12px;background:#fff;padding:10px}
.qr.empty{max-width:280px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;
text-align:center;color:#4b3a6b;font-size:13px;background:#f4f1fb}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px 14px;margin:0}
dt{color:var(--muted);font-size:13px;white-space:nowrap}
dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:16px 0 0}
.plan{display:flex;flex-direction:column;gap:2px;padding:12px 10px;border-radius:12px;border:1px solid var(--line);
background:#1b1430;color:var(--text);cursor:pointer;font:inherit;text-align:center}
.plan[aria-pressed="true"]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.plan-label{font-size:13px;color:var(--muted)}
.plan-amount{font-weight:700}
button.primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;
width:100%;min-height:50px;margin-top:16px;padding:14px;border-radius:12px;border:0;
background:linear-gradient(135deg,#a78bfa,#7c3aed);color:#fff;font-weight:700;font-size:15px;cursor:pointer}
button.primary[disabled]{opacity:.5;cursor:not-allowed}
ul{list-style:none;padding:0;margin:0}
li{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);font-size:13px}
li span{min-width:0;overflow-wrap:anywhere}
.muted{color:var(--muted)}
#msg{margin-top:12px;font-size:13px;min-height:20px;overflow-wrap:anywhere}
a.back{display:inline-flex;align-items:center;gap:6px;margin-top:14px;color:var(--muted);
font-size:13px;text-decoration:none;padding:10px 0}
a.back svg{width:16px;height:16px}
.free{display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center;padding:10px 0 6px}
.free-badge{font-size:15px;font-weight:700;color:#0b0713;background:var(--ok);padding:7px 16px;border-radius:999px}
.free p{margin:0;color:var(--muted);font-size:13px;line-height:1.6}
@media (max-width:380px){
  body{padding-left:12px;padding-right:12px}
  .card{padding:14px}
  dl{grid-template-columns:1fr;gap:2px}
  dt{font-size:12px;margin-top:8px}
  h1{font-size:18px}
}
`;

export function paymentPage({ user, planList, payee, qr, payments, method = "KPay", free = false }) {
  const single = planList.length === 1 ? planList[0] : null;
  const options = planList
    .map(
      (plan) =>
        `<button class="plan" data-plan="${escapeHtml(plan.id)}" data-amount="${plan.amount}">
           <span class="plan-label">${escapeHtml(plan.label)}</span>
           <span class="plan-amount">${escapeHtml(money(plan.amount))}</span>
         </button>`,
    )
    .join("");

  const history = payments.length
    ? payments
        .map(
          (payment) =>
            `<li><span>${escapeHtml(money(payment.amount))} · ${escapeHtml(payment.status)}</span>
             <span class="muted">${new Date(payment.created_at * 1000).toISOString().slice(0, 10)}</span></li>`,
        )
        .join("")
    : "<li class=\"muted\">မရှိသေးပါ</li>";

  const qrBlock = qr
    ? `<img class="qr" src="${escapeHtml(qr)}" alt="KPay QR" loading="lazy"
         onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'qr empty',innerHTML:'QR ဖိုင် မတွေ့ပါ<br><small>public/payment/kpay/kpay.png</small>'}))" />`
    : `<div class="qr empty">QR မသတ်မှတ်ရသေးပါ<br /><small>PAYMENT_QR_URL ထည့်ပါ</small></div>`;

  return `<!doctype html>
<html lang="my">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ငွေပေးချေမှု · Myanmar TTS App</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/pay.css" />
</head>
<body>
<div class="wrap">
  <div class="h"><span class="icon">${icon("card", 18)}</span><h1>ငွေပေးချေမှု</h1></div>
  <p class="lead">QR ကို scan ပြီး ငွေလွှဲကာ အောက်က ခလုတ်ကို နှိပ်ပါ။ Admin အတည်ပြုပြီးရင် အကောင့် သက်တမ်း တိုးသွားပါမယ်။</p>

  <div class="card">
    ${
      free
        ? `<div class="free">
             <div class="free-badge">✅ Admin</div>
             <p>သင့်အကောင့်ကို <b>အခမဲ့</b> အသုံးပြုနိုင်ပါတယ်။ ငွေပေးချေရန် မလိုပါ။</p>
           </div>
           <dl>
             <dt>Username</dt><dd>${escapeHtml(userName(user))}</dd>
             <dt>Login Gmail</dt><dd>${escapeHtml(user.email)}</dd>
             <dt>အခန်းကဏ္ဍ</dt><dd>Admin · free</dd>
           </dl>`
        : `${qrBlock}
           <dl>
             <dt>Username</dt><dd>${escapeHtml(userName(user))}</dd>
             <dt>Login Gmail</dt><dd>${escapeHtml(user.email)}</dd>
             <dt>ပမာဏ</dt><dd id="amount">${single ? escapeHtml(money(single.amount)) : "—"}</dd>
             <dt>နည်းလမ်း</dt><dd>${escapeHtml(method)}</dd>
             <dt>လက်ခံသူ</dt><dd>${escapeHtml(payee)}</dd>
           </dl>
           ${single ? "" : `<div class="plans" id="plans">${options}</div>`}
           <button class="primary" id="submit" ${single ? "" : "disabled"}>${icon("check", 18)}<span>ငွေလွှဲပြီးပါပြီ — အတည်ပြုချက် တောင်းမည်</span></button>
           <div id="msg"></div>`
    }
  </div>

  <div class="card">
    <strong>မှတ်တမ်း</strong>
    <ul>${history}</ul>
  </div>

  <a class="back" href="/">${icon("arrowLeft", 16)}<span>အကောင့် စာမျက်နှာ</span></a>
</div>
${free ? "" : `<script>
(function () {
  var selected = ${single ? JSON.stringify(single.id) : "null"};
  var msg = document.getElementById("msg");
  var submit = document.getElementById("submit");
  var amount = document.getElementById("amount");

  document.querySelectorAll(".plan").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll(".plan").forEach(function (other) { other.setAttribute("aria-pressed", "false"); });
      button.setAttribute("aria-pressed", "true");
      selected = button.dataset.plan;
      amount.textContent = button.dataset.amount.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",") + " MMK";
      submit.disabled = false;
    });
  });

  submit.addEventListener("click", function () {
    if (!selected) return;
    submit.disabled = true;
    msg.textContent = "ပို့နေသည်…";
    fetch("/api/payment", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan: selected })
    })
      .then(function (response) { return response.json(); })
      .then(function (data) {
        if (data.error) {
          msg.textContent = data.message || data.error;
          submit.disabled = false;
          return;
        }
        msg.textContent = "✅ တောင်းဆိုမှု ပို့ပြီးပါပြီ — admin အတည်ပြုချက် စောင့်ပါ။";
      })
      .catch(function () {
        msg.textContent = "မအောင်မြင်ပါ၊ ပြန်စမ်းပါ။";
        submit.disabled = false;
      });
  });
})();
</script>`}
</body>
</html>`;
}
