import { icon } from "./icons.js";

export const stylesCss = `
:root{--bg:#07050f;--panel:rgba(168,85,247,.10);--line:rgba(168,85,247,.28);
--txt:#f5f3ff;--muted:#a79ac8;--neon:#a855f7;--cyan:#22d3ee;--ok:#34d399;--bad:#fb7185}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100dvh;background:
radial-gradient(900px 520px at 12% -8%,rgba(168,85,247,.34),transparent 60%),
radial-gradient(760px 460px at 92% 6%,rgba(34,211,238,.18),transparent 62%),var(--bg);
color:var(--txt);font-family:Inter,"Noto Sans Myanmar",system-ui,sans-serif;
padding:max(24px,env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom))}
.wrap{max-width:520px;margin:0 auto}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:.02em;margin-bottom:18px;font-size:15px}
.icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:12px;
background:linear-gradient(135deg,#7c3aed,#22d3ee);color:#fff;flex:0 0 auto;box-shadow:0 8px 20px rgba(124,58,237,.35)}
.icon svg{width:19px;height:19px}
.icon.sm{width:30px;height:30px;border-radius:10px}
.icon.sm svg{width:16px;height:16px}
.h{display:flex;align-items:center;gap:12px;margin:0 0 6px}
.h h1{margin:0}
.dot{width:10px;height:10px;border-radius:50%;background:var(--neon);box-shadow:0 0 14px var(--neon)}
.thin{color:var(--muted);font-weight:400}
.card{background:linear-gradient(160deg,rgba(168,85,247,.16),rgba(255,255,255,.03));
border:1px solid var(--line);border-radius:18px;padding:20px;backdrop-filter:blur(18px);
box-shadow:0 24px 60px rgba(10,4,24,.55)}
h1{font-size:21px;margin:0 0 6px;line-height:1.3}
p.lead{color:var(--muted);font-size:13px;margin:0 0 18px;line-height:1.65}
label{display:block;font-size:12px;color:var(--muted);margin:14px 0 6px;letter-spacing:.04em}
input{width:100%;padding:13px 14px;border-radius:12px;border:1px solid rgba(168,85,247,.22);
background:rgba(9,6,18,.72);color:var(--txt);font-size:16px;outline:none}
input:focus{border-color:var(--neon);box-shadow:0 0 0 3px rgba(168,85,247,.18)}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;
width:100%;min-height:48px;margin-top:16px;padding:13px;border:0;border-radius:12px;
cursor:pointer;font-size:15px;font-weight:600;color:#fff;
background:linear-gradient(120deg,#7c3aed,#a855f7 45%,#22d3ee)}
button:disabled{opacity:.55;cursor:progress}
.tabs{display:flex;gap:6px;margin-bottom:16px;overflow-x:auto;scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.tab{flex:1 0 auto;min-width:86px;padding:10px 8px;border-radius:11px;border:1px solid rgba(168,85,247,.22);
background:rgba(255,255,255,.02);color:var(--muted);font-size:13px;cursor:pointer;text-align:center}
.tab.on{border-color:var(--neon);color:var(--txt);background:rgba(168,85,247,.18)}
.hide{display:none!important}
.msg{margin-top:16px;font-size:13px;line-height:1.6;padding:12px 14px;border-radius:12px;
border:1px solid transparent;overflow-wrap:anywhere}
.msg.ok{color:var(--ok);border-color:rgba(52,211,153,.4);background:rgba(52,211,153,.08)}
.msg.bad{color:var(--bad);border-color:rgba(251,113,133,.4);background:rgba(251,113,133,.08)}
.msg.info{color:#c4b5fd;border-color:rgba(168,85,247,.35);background:rgba(168,85,247,.10)}
.acct{display:grid;gap:10px;margin:4px 0 6px}
.acct-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;
font-size:13px;border-bottom:1px dashed rgba(168,85,247,.18);padding-bottom:9px}
.acct-row span{color:var(--muted);flex:0 0 auto}
.acct-row b{font-weight:600;text-align:right;overflow-wrap:anywhere;min-width:0}
.pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}
.pill.ok{background:rgba(52,211,153,.16);color:var(--ok)}
.pill.warn{background:rgba(251,191,36,.16);color:#fbbf24}
.meta{margin-top:14px;font-size:11px;color:#7c6ba8;letter-spacing:.04em;text-align:center}
.meta a{color:#c4b5fd;display:inline-block;padding:8px 4px}
code{background:rgba(168,85,247,.16);padding:2px 6px;border-radius:6px;font-size:12px;overflow-wrap:anywhere}
.ghost{display:inline-flex;align-items:center;justify-content:center;gap:8px;
width:100%;min-height:48px;margin-top:10px;padding:13px;border-radius:12px;
text-align:center;text-decoration:none;font-size:14px;font-weight:600;
background:transparent;border:1px solid rgba(168,85,247,.3);color:#c4b5fd}
.ghost svg{opacity:.92}
.linkbtn{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:7px 12px;border-radius:11px;
border:1px solid rgba(168,85,247,.28);background:rgba(168,85,247,.10);
color:#c4b5fd;text-decoration:none;font-size:11px}
@media (max-width:380px){
  body{padding-left:12px;padding-right:12px}
  .card{padding:16px;border-radius:16px}
  h1{font-size:19px}
  .tab{font-size:12px;min-width:78px}
}
`;

export function pageHtml() {
  return `<!doctype html>
<html lang="my">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#07050f">
<title>Myanmar TTS App · Accounts</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<div class="wrap">
  <div class="brand"><span class="icon">${icon("speaker", 18)}</span><span>Myanmar <span class="thin">TTS App</span></span></div>
  <div class="card">
    <h1 id="title">Create your account</h1>
    <p class="lead" id="lead">Gmail လိပ်စာ တကယ်ဟုတ်မဟုတ် ကုဒ်ပို့ပြီး စစ်ပါတယ်။</p>

    <div class="tabs" id="tabs">
      <div class="tab on" data-view="register">Register</div>
      <div class="tab" data-view="verify">Verify</div>
      <div class="tab" data-view="login">Sign in</div>
    </div>

    <form id="form-register" data-view="register">
      <label for="r-email">Email</label>
      <input id="r-email" name="email" type="email" autocomplete="email" placeholder="you@gmail.com" required>
      <label for="r-password">Password</label>
      <input id="r-password" name="password" type="password" autocomplete="new-password" placeholder="အနည်းဆုံး ၈ လုံး" required>
      <div id="turnstile-slot"></div>
      <button type="submit">Register</button>
    </form>

    <form id="form-verify" data-view="verify" class="hide">
      <label for="v-email">Email</label>
      <input id="v-email" name="email" type="email" autocomplete="email" placeholder="you@gmail.com" required>
      <label for="v-code">6-digit code</label>
      <input id="v-code" name="code" inputmode="numeric" maxlength="6" placeholder="000000" required>
      <button type="submit">Verify</button>
      <button type="button" class="ghost" id="resend">ကုဒ် ပြန်ပို့</button>
    </form>

    <form id="form-login" data-view="login" class="hide">
      <label for="l-email">Email</label>
      <input id="l-email" name="email" type="email" autocomplete="email" placeholder="you@gmail.com" required>
      <label for="l-password">Password</label>
      <input id="l-password" name="password" type="password" autocomplete="current-password" required>
      <button type="submit">Sign in</button>
    </form>

    <div id="signed" class="hide">
      <div class="acct">
        <div class="acct-row"><span>အကောင့်</span><b id="acct-email">—</b></div>
        <div class="acct-row"><span>အခြေအနေ</span><b id="acct-status">—</b></div>
        <div class="acct-row"><span>သက်တမ်း</span><b id="acct-until">—</b></div>
      </div>
      <a class="ghost hide" id="pay-link" href="/pay">${icon("card", 18)}<span>ငွေပေးချေရန်</span></a>
      <button type="button" class="ghost" id="logout">${icon("logout", 18)}<span>Sign out</span></button>
    </div>

    <div id="msg" class="msg hide"></div>
    <p class="meta" id="meta"></p>
    <p class="meta"><a class="linkbtn" href="/download/">${icon("download", 15)}<span>Android APK ရယူရန်</span></a> · v2.5</p>
  </div>
</div>
<script src="/app.js" defer></script>
</body>
</html>`;
}

export const appJs = `
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var msg = $("msg"), meta = $("meta");
  var state = { turnstile: null };

  function show(text, kind) {
    msg.textContent = text;
    msg.className = "msg " + (kind || "info");
  }
  function setView(name) {
    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.classList.toggle("on", tab.dataset.view === name);
    });
    document.querySelectorAll("form[data-view]").forEach(function (form) {
      form.classList.toggle("hide", form.dataset.view !== name);
    });
    $("title").textContent =
      name === "login" ? "Welcome back" : name === "verify" ? "Check your inbox" : "Create your account";
  }
  function api(path, body) {
    return fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.message || data.detail || ("HTTP " + res.status));
          err.code = data.error;
          throw err;
        }
        return data;
      });
    });
  }
  function signedIn(user) {
    document.querySelectorAll("form[data-view]").forEach(function (f) { f.classList.add("hide"); });
    $("tabs").classList.add("hide");
    $("signed").classList.remove("hide");

    var pending = user.status && user.status !== "active";
    var admin = user.is_admin || user.role === "admin";
    var paid = Number(user.paid_until || 0) * 1000 > Date.now();
    var until = user.paid_until
      ? new Date(user.paid_until * 1000).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
      : null;

    $("acct-email").textContent = user.email + (user.provider === "google" ? " · Google" : "");
    $("acct-status").innerHTML = pending
      ? '<span class="pill warn">⏳ အတည်ပြုချက် စောင့်နေသည်</span>'
      : admin
        ? '<span class="pill ok">✅ Admin · အခမဲ့</span>'
        : paid
          ? '<span class="pill ok">✅ အသုံးပြုခွင့် ရှိသည်</span>'
          : '<span class="pill warn">💳 ငွေပေးချေရန် လိုသည်</span>';
    $("acct-until").textContent = admin ? "အခမဲ့ (အကန့်အသတ် မရှိ)" : until ? until : "—";

    $("pay-link").classList.toggle("hide", admin || paid || pending);

    $("title").textContent = pending ? "Pending approval" : admin ? "Admin အကောင့်" : "You are verified";
    $("lead").textContent = pending
      ? "Telegram bot ကနေ admin အတည်ပြုပြီးရင် အသုံးပြုနိုင်ပါမယ်။"
      : admin
        ? "သင့်အကောင့်ကို အခမဲ့ အသုံးပြုနိုင်ပါတယ် — ငွေပေးချေရန် မလိုပါ။"
        : "Gmail လိပ်စာ အတည်ပြုပြီးပါပြီ။";
  }

  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () { setView(tab.dataset.view); });
  });

  $("form-register").addEventListener("submit", function (event) {
    event.preventDefault();
    var payload = {
      email: $("r-email").value,
      password: $("r-password").value,
      turnstile: state.turnstile
    };
    show("Sending code…", "info");
    api("/api/auth/register", payload).then(function (data) {
      $("v-email").value = payload.email;
      setView("verify");
      if (data.dev_code) {
        $("v-code").value = data.dev_code;
        show("DEV MODE · code: " + data.dev_code, "info");
      } else {
        show(data.message || "ကုဒ် ပို့ပြီးပါပြီ။ Inbox (နဲ့ Spam) ကို စစ်ပါ။", "ok");
      }
    }).catch(function (err) {
      show(err.message, "bad");
      if (window.turnstile) { try { window.turnstile.reset(); } catch (e) {} }
    });
  });

  $("form-verify").addEventListener("submit", function (event) {
    event.preventDefault();
    show("Checking…", "info");
    api("/api/auth/verify", { email: $("v-email").value, code: $("v-code").value })
      .then(function (data) { show("အတည်ပြုပြီးပါပြီ။", "ok"); signedIn(data.user); })
      .catch(function (err) { show(err.message, "bad"); });
  });

  $("resend").addEventListener("click", function () {
    show("Resending…", "info");
    api("/api/auth/resend", { email: $("v-email").value })
      .then(function (data) {
        if (data.dev_code) { $("v-code").value = data.dev_code; show("DEV MODE · code: " + data.dev_code, "info"); }
        else show("ကုဒ် အသစ် ပို့ပြီးပါပြီ။", "ok");
      })
      .catch(function (err) { show(err.message, "bad"); });
  });

  $("form-login").addEventListener("submit", function (event) {
    event.preventDefault();
    show("Signing in…", "info");
    api("/api/auth/login", { email: $("l-email").value, password: $("l-password").value })
      .then(function (data) { show("ဝင်ပြီးပါပြီ။", "ok"); signedIn(data.user); })
      .catch(function (err) {
        if (err.code === "needs_verification") {
          $("v-email").value = $("l-email").value;
          setView("verify");
          show(err.message, "bad");
        } else { show(err.message, "bad"); }
      });
  });

  $("logout").addEventListener("click", function () {
    api("/api/auth/logout", {}).then(function () { location.reload(); });
  });

  fetch("/api/health").then(function (r) { return r.json(); }).then(function (data) {
    var bits = ["D1 " + (data.db ? "ok" : "off"), "mail " + (data.mail ? "on" : "off")];
    if (data.google) bits.push("google on");
    meta.textContent = bits.join(" · ");
  }).catch(function () {});

  fetch("/api/auth/me").then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) { if (data && data.user) signedIn(data.user); })
    .catch(function () {});

  if (window.TURNSTILE_SITE_KEY) {
    var script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onload = function () {
      window.turnstile.render("#turnstile-slot", {
        sitekey: window.TURNSTILE_SITE_KEY,
        theme: "dark",
        callback: function (token) { state.turnstile = token; }
      });
    };
    document.head.appendChild(script);
  }
})();
`;
