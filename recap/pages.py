from html import escape

from . import config

NAV = (
    ("home", "/", "Home", "◈"),
    ("start", "/start", "Get Started", "✦"),
    ("studio", "/studio", "Studio", "♫"),
    ("dashboard", "/dashboard", "Billing", "▤"),
    ("docs", "/docs", "Docs", "≡"),
    ("about", "/about", "About", "◎"),
)


def _asset(kind: str) -> str:
    built = config.BASE_DIR / "ui" / "static" / "dist" / f"app.min.{kind}"
    if built.exists():
        return f"/static/dist/app.min.{kind}"
    return f"/static/app.{kind}"


def _nav(active: str) -> str:
    top = "".join(
        f'<a class="navlink{" on" if key == active else ""}" href="{href}">{label}</a>'
        for key, href, label, _ in NAV
    )
    mobile = "".join(
        f'<a class="mobtn{" on" if key == active else ""}" href="{href}">'
        f'<span class="micon">{icon}</span><span class="mlabel">{label}</span></a>'
        for key, href, label, icon in NAV
    )
    return f"""
    <header class="topbar glass">
      <a class="brand" href="/"><span class="dot"></span>Recap<span class="brandthin">Studio</span></a>
      <nav class="nav">{top}</nav>
      <a class="ghostbtn" href="/start">Get Started</a>
    </header>
    <nav class="mobilebar glass">{mobile}</nav>
    """


def shell(active: str, title: str, body: str) -> str:
    return f"""<!doctype html>
<html lang="my">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#07050f">
<title>{escape(title)} · {config.APP_NAME}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;800&family=Noto+Sans+Myanmar:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{_asset("css")}">
</head>
<body data-page="{active}">
<div class="aurora" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
{_nav(active)}
<main class="page">{body}</main>
<footer class="foot">
  <span>© 2026 {config.APP_NAME}</span>
  <span class="sep">·</span>
  <a href="/docs">Docs</a>
  <span class="sep">·</span>
  <a href="/about">About</a>
  <span class="sep">·</span>
  <span class="muted">Nara Mini v1 (Apache-2.0) · F5-TTS (CC BY-NC 4.0)</span>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="{_asset("js")}" defer></script>
</body>
</html>"""


HOME = """
<section class="hero">
  <div class="heroText">
    <span class="pill">◉ Burmese &amp; English narration engine</span>
    <h1>Turn a movie plot into a <span class="neon">cinematic recap</span> in minutes.</h1>
    <p class="lead">Myanmar TTS App is a narration workspace: write the beat sheet, pick a Burmese
    voice, and export a clean 24 kHz track. Access is approved by the operator through Telegram,
    and every render is metered by credits.</p>
    <div class="cta">
      <a class="btn primary" href="/start">Get Started</a>
      <a class="btn glass" href="/studio">Open Studio</a>
    </div>
    <ul class="ticks">
      <li>Four Burmese voices, one English-friendly engine</li>
      <li>Cloudflare Turnstile in front of every sign-up</li>
      <li>Telegram accept / reject for operator control</li>
    </ul>
  </div>
  <div class="heroArt">
    <div class="orb">
      <div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div>
      <div class="orbCore">◉</div>
    </div>
    <div class="bars" aria-hidden="true">
      <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    </div>
  </div>
</section>

<section class="grid4">
  <article class="glass card">
    <span class="ic">✦</span><h3>Get Started</h3>
    <p>Name, email and a short note. Turnstile filters bots, then the request lands in Telegram.</p>
    <a class="link" href="/start">Request access →</a>
  </article>
  <article class="glass card">
    <span class="ic">▤</span><h3>Payment dashboard</h3>
    <p>Buy credits, watch the balance drain per 100 characters, and keep every invoice.</p>
    <a class="link" href="/dashboard">Open billing →</a>
  </article>
  <article class="glass card">
    <span class="ic">♫</span><h3>Speaker studio</h3>
    <p>One big button: generate, play, pause, scrub and download the WAV. Live waveform included.</p>
    <a class="link" href="/studio">Enter studio →</a>
  </article>
  <article class="glass card">
    <span class="ic">◈</span><h3>Protected build</h3>
    <p>Logic and keys stay on the server; the shipped bundle is minified and string-encrypted.</p>
    <a class="link" href="/docs#protection">How it works →</a>
  </article>
</section>

<section class="steps glass">
  <div class="step"><span class="n">01</span><b>Request</b><p>Turnstile + Telegram approval.</p></div>
  <div class="step"><span class="n">02</span><b>Top up</b><p>Buy a credit pack in the dashboard.</p></div>
  <div class="step"><span class="n">03</span><b>Render</b><p>Press the speaker, export the recap.</p></div>
</section>
"""

START = """
<section class="phead">
  <h1>Get Started</h1>
  <p class="lead">Access ကို operator က Telegram မှာ accept/reject လုပ်ပါတယ်။
  Form ဖြည့်ပြီး ခဏစောင့်ပါ — status ကို ဒီစာမျက်နှာမှာ အလိုအလျောက် refresh ဖြစ်ပါတယ်။</p>
</section>

<div class="two">
  <form class="glass card form" id="accessForm">
    <h2>Access request</h2>
    <label>Name<input name="name" required maxlength="80" placeholder="Aung Aung" autocomplete="name"></label>
    <label>Email<input name="email" type="email" required placeholder="you@studio.com" autocomplete="email"></label>
    <label>What will you recap?<textarea name="note" maxlength="400" rows="3"
      placeholder="Weekly action-movie recaps for a 90k TikTok channel"></textarea></label>
    __TURNSTILE__
    <button class="btn primary wide" type="submit" id="accessSubmit">Request access</button>
    <p class="hint" id="accessHint">Turnstile က bot တွေကို စစ်ထုတ်တယ်။ Spam တင်ရင် 5 မိနစ် ပိတ်ခံရမယ်။</p>
  </form>

  <aside class="glass card statuscard">
    <h2>Status</h2>
    <div class="statusrow" id="statusRow">
      <span class="chip idle" id="statusChip">no request</span>
    </div>
    <p class="muted" id="statusText">Request တင်ပြီးရင် ဒီမှာ pending → approved/rejected ပြောင်းလဲတာ တွေ့ရမယ်။</p>
    <ol class="flowlist">
      <li><b>Turnstile</b> — browser token ကို server က Cloudflare ဆီ စစ်</li>
      <li><b>Telegram</b> — operator ဆီ Accept / Reject button ပါ card ရောက်</li>
      <li><b>Session</b> — approve ဖြစ်တာနဲ့ signed cookie နဲ့ studio ဖွင့်လို့ရ</li>
    </ol>
    <div class="cta small">
      <a class="btn glass" href="/studio">Studio</a>
      <a class="btn glass" href="/dashboard">Billing</a>
    </div>
  </aside>
</div>
"""

DASHBOARD = """
<section class="phead">
  <h1>Payment dashboard</h1>
  <p class="lead">Credits, invoices နဲ့ usage အားလုံး ဒီမှာ။ 1 credit = 100 characters။</p>
</section>

<section class="glass balance" id="balanceCard">
  <div>
    <span class="label">Credit balance</span>
    <strong id="creditValue">—</strong>
  </div>
  <div class="balright">
    <span class="chip" id="accountChip">loading</span>
    <span class="muted" id="accountEmail"></span>
  </div>
</section>

<section class="plans" id="planGrid"></section>

<section class="two">
  <div class="glass card">
    <h2>Invoices</h2>
    <table class="table" id="invoiceTable">
      <thead><tr><th>Order</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody><tr><td colspan="4" class="muted">No invoices yet.</td></tr></tbody>
    </table>
  </div>
  <div class="glass card">
    <h2>Recent renders</h2>
    <ul class="usage" id="usageList"><li class="muted">Nothing rendered yet.</li></ul>
  </div>
</section>
"""

STUDIO = """
<section class="phead">
  <h1>Speaker studio</h1>
  <p class="lead">စာသားရိုက် → voice ရွေး → speaker နှိပ်။ Render ပြီးတာနဲ့ တိုက်ရိုက် နားထောင်နိုင်၊
  WAV ဒေါင်းလုပ်နိုင်ပါတယ်။</p>
</section>

<div class="studio">
  <div class="glass card composer">
    <div class="rowhead">
      <h2>Script</h2>
      <span class="muted"><span id="charCount">0</span>/1200 · <span id="costHint">1 credit</span></span>
    </div>
    <textarea id="script" rows="9" maxlength="1200"
      placeholder="ဒီဇာတ်ကားက လူတစ်ယောက်ရဲ့ ဘဝကို ပြောင်းလဲပစ်တဲ့ ညတစ်ညကနေ စပါတယ်…"></textarea>

    <div class="rowhead"><h2>Voice</h2><span class="muted" id="voiceMeta">nara · 24 kHz</span></div>
    <div class="voicegrid" id="voiceGrid"></div>

    <div class="rowhead"><h2>Pace</h2><span class="muted" id="speedLabel">1.0×</span></div>
    <input class="range" id="speed" type="range" min="0.7" max="1.4" step="0.05" value="1.0">
  </div>

  <div class="glass card deck">
    <div class="decktop">
      <span class="chip" id="deckState">idle</span>
      <span class="muted" id="deckMeta">credits —</span>
    </div>

    <button class="speaker" id="speakerBtn" aria-label="Generate and play narration">
      <span class="sring s1"></span><span class="sring s2"></span><span class="sring s3"></span>
      <span class="score"><span class="sicon" id="sIcon">▶</span></span>
    </button>

    <canvas class="wave" id="wave" height="72"></canvas>

    <div class="transport">
      <button class="tbtn" id="playBtn" aria-label="Play or pause">▶</button>
      <div class="scrub"><div class="scrubfill" id="scrubFill"></div></div>
      <span class="time"><span id="tCur">0:00</span> / <span id="tDur">0:00</span></span>
    </div>

    <div class="deckactions">
      <button class="btn glass" id="downloadBtn" disabled>WAV ဒေါင်းလုပ်</button>
      <a class="btn ghost" href="/dashboard">Buy credits</a>
    </div>
    <p class="hint" id="studioHint">Speaker ကို နှိပ်ရင် render + play တစ်ခါတည်း လုပ်ပါတယ်။ Space နဲ့လည်း ရပါတယ်။</p>
  </div>
</div>
"""

DOCS = """
<section class="phead">
  <h1>Docs</h1>
  <p class="lead">API, integration, deployment နဲ့ code protection အားလုံး။</p>
</section>

<div class="docs">
  <nav class="glass toc">
    <a href="#quickstart">Quickstart</a>
    <a href="#api">API</a>
    <a href="#access">Access control</a>
    <a href="#payment">Payments</a>
    <a href="#protection">Code protection</a>
    <a href="#deploy">Deploy</a>
  </nav>

  <div class="docbody">
    <section class="glass card" id="quickstart">
      <h2>Quickstart</h2>
      <pre><code>pip install -e ".[recap]"
export RECAP_SECRET=$(openssl rand -hex 32)
export TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=...
export TURNSTILE_SITE_KEY=... TURNSTILE_SECRET=...
python -m recap.build          # obfuscate the client bundle
uvicorn recap.main:app --port 8001</code></pre>
      <p>Speech engine ကို သီးသန့် run ပါ (<code>myanmar-tts serve --port 12000</code>)။ Recap app က
      <code>RECAP_ENGINE_URL</code> ကတဆင့် ခေါ်ပါတယ်။</p>
    </section>

    <section class="glass card" id="api">
      <h2>API</h2>
      <table class="table">
        <thead><tr><th>Method</th><th>Path</th><th>Purpose</th></tr></thead>
        <tbody>
          <tr><td>POST</td><td>/api/access</td><td>Access request + Turnstile token</td></tr>
          <tr><td>GET</td><td>/api/access/status</td><td>Session status</td></tr>
          <tr><td>POST</td><td>/api/telegram/webhook</td><td>Accept / Reject callback</td></tr>
          <tr><td>GET</td><td>/api/plans</td><td>Credit packs</td></tr>
          <tr><td>POST</td><td>/api/orders</td><td>Create order</td></tr>
          <tr><td>POST</td><td>/api/orders/{id}/checkout</td><td>Pay + credit the account</td></tr>
          <tr><td>POST</td><td>/api/speak</td><td>Render WAV (credits deducted)</td></tr>
        </tbody>
      </table>
    </section>

    <section class="glass card" id="access">
      <h2>Access control</h2>
      <p>1. Browser က Turnstile token ထုတ်တယ်။ 2. Server က <code>siteverify</code> ကို ခေါ်ပြီး စစ်တယ်။
      3. အောင်မြင်ရင် user ကို <code>pending</code> အဖြစ် သိမ်းပြီး Telegram ကို inline keyboard ပို့တယ်။
      4. Operator က Accept/Reject နှိပ်ရင် webhook က status ပြောင်းတယ်။</p>
      <pre><code>curl -X POST https://api.telegram.org/bot$TOKEN/setWebhook \
  -d url=https://your.app/api/telegram/webhook \
  -d secret_token=$TELEGRAM_WEBHOOK_SECRET</code></pre>
      <p>Webhook က <code>X-Telegram-Bot-Api-Secret-Token</code> မမှန်ရင် 401 ပြန်တယ်။</p>
    </section>

    <section class="glass card" id="payment">
      <h2>Payments</h2>
      <p>ตอนนี้ <code>/api/orders/{id}/checkout</code> က simulated provider သုံးတယ်။ Production မှာ
      Stripe / KBZPay / WavePay ကို ဒီနေရာမှာ အစားထိုးပါ — order ကို <code>paid</code> လုပ်ပြီး
      credits ထည့်တဲ့ logic က အတူတူပါ။ Webhook signature ကို မဖြစ်မနေ စစ်ပါ။</p>
    </section>

    <section class="glass card" id="protection">
      <h2>Code protection</h2>
      <p><b>ရိုးသားစွာ:</b> browser ဆီ ရောက်တဲ့ JavaScript ကို လုံးဝ "decode မရ" အောင် လုပ်လို့ မရပါ။
      ဒါကြောင့် ဒီ app မှာ လုပ်ထားတာက —</p>
      <ul class="ticks">
        <li>Business logic နဲ့ key အားလုံး server ပေါ်မှာ (client မှာ secret မရှိ)</li>
        <li><code>python -m recap.build</code> — minify + identifier ဖျောက် + string literal တွေကို XOR/base64 နဲ့ encode</li>
        <li>CSP, <code>X-Frame-Options</code>, <code>no-store</code> — source map မထုတ်</li>
        <li>Backend ကို binary အဖြစ် ထုတ်ချင်ရင် Nuitka / PyInstaller (bytecode ကို ဖျောက်ဖို့ PyArmor က commercial)</li>
      </ul>
      <p>Client bundle ကို ဖတ်နိုင်သူက function name တွေ ပျောက်နေတာနဲ့ string တွေ ဖတ်မရတာကို တွေ့ရမယ်။
      ဒါပေမဲ့ determined attacker ကို မတားနိုင်ပါ — ဒါကြောင့် ငွေ/ခွင့်ပြုချက် logic ကို server မှာပဲ ထားတယ်။</p>
    </section>

    <section class="glass card" id="deploy">
      <h2>Deploy</h2>
      <p>Cloudflare နောက်မှာ run ပါ (proxy on)။ <code>cf-connecting-ip</code> ကို rate limit အတွက်
      သုံးတယ်။ Docker image နဲ့ run ရင် <code>RECAP_DB</code> ကို volume ပေါ်ထားပါ။</p>
    </section>
  </div>
</div>
"""

ABOUT = """
<section class="phead">
  <h1>About</h1>
  <p class="lead">Myanmar TTS App က မြန်မာ creator တွေအတွက် movie recap narration ကို
  အမြန်ဆုံး ထုတ်နိုင်အောင် ဆောက်ထားတဲ့ workspace ပါ။</p>
</section>

<section class="two">
  <div class="glass card">
    <h2>ဘာကြောင့် ဒီ app</h2>
    <p>Recap video တစ်ပုဒ်မှာ narration က အချိန်အများဆုံး ကုန်တဲ့ အပိုင်းပါ။ စာသားရေးပြီး အသံသွင်းဖို့
    studio ငှားရတာ ကြာတယ်။ ဒီမှာ beat sheet ရေးပြီး speaker တစ်ချက်နှိပ်ရုံနဲ့ 24 kHz track ရပါတယ်။</p>
    <ul class="ticks">
      <li>မြန်မာ ၄ သံ + English ရော ဖတ်နိုင်</li>
      <li>Credit စနစ်နဲ့ တိကျတဲ့ ကုန်ကျစရိတ်</li>
      <li>Operator control — Telegram က accept/reject</li>
    </ul>
  </div>
  <div class="glass card">
    <h2>Engines &amp; licenses</h2>
    <table class="table">
      <tbody>
        <tr><td>Nara Mini v1</td><td>Apache-2.0</td><td>commercial OK</td></tr>
        <tr><td>F5-TTS Burmese v2</td><td>CC BY-NC 4.0</td><td>non-commercial</td></tr>
      </tbody>
    </table>
    <p class="muted">Nara Mini v1 by Nara contributors — naraaudio.app ·
    huggingface.co/YeeNyunn/nara-mini-v1</p>
  </div>
</section>
"""


def start_page() -> str:
    if config.TURNSTILE_SITE_KEY:
        widget = (
            f'<div class="turnstile"><div class="cf-turnstile" data-sitekey="{escape(config.TURNSTILE_SITE_KEY)}"'
            ' data-theme="dark" data-appearance="always"></div></div>'
            '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>'
        )
    else:
        widget = (
            '<div class="turnstile devbox"><b>Turnstile: dev mode</b>'
            "<span>TURNSTILE_SITE_KEY မသတ်မှတ်ထားလို့ bot check ကို ကျော်ထားတယ်။</span></div>"
        )
    return START.replace("__TURNSTILE__", widget)
