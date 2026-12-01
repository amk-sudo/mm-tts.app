DESIGN_PAGE = """<!doctype html>
<html lang="my"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Myanmar TTS Engine — Design Spec</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Myanmar:wght@400;500;600&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
 :root{
  --bg:#0a0c11;--card:#12161f;--line:#232a3a;--text:#e9ecf2;--muted:#8b93a7;
  --accent:#7c5cff;--accent2:#22d3ee;--ok:#34d399;--warn:#fbbf24;--err:#f87171;
 }
 *{box-sizing:border-box}
 body{margin:0;background:radial-gradient(1100px 560px at 12% -10%,#1b2140 0%,var(--bg) 58%);
  color:var(--text);font-family:'Noto Sans Myanmar','Inter',system-ui,sans-serif;font-size:14px;line-height:1.6}
 .mono{font-family:'JetBrains Mono',ui-monospace,monospace}
 .wrap{max-width:1040px;margin:0 auto;padding:40px 20px 80px}
 h1{font-size:26px;margin:0 0 6px;letter-spacing:-.02em}
 h1 b{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
 h2{font-size:15px;margin:0 0 4px}
 .lead{color:var(--muted);font-size:13.5px;margin:0}
 nav{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0 6px}
 nav a{font-size:12px;color:var(--muted);text-decoration:none;border:1px solid var(--line);border-radius:99px;padding:5px 11px}
 nav a:hover{color:var(--text);border-color:#39415a}
 section{margin-top:34px}
 .sechead{display:flex;align-items:baseline;gap:10px;margin-bottom:14px}
 .sechead span{font-size:11px;color:var(--accent2);letter-spacing:.1em;text-transform:uppercase}
 .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
 .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
 .card p{margin:6px 0 0;color:var(--muted);font-size:12.5px;line-height:1.65}
 .num{display:inline-flex;width:18px;height:18px;border-radius:50%;background:rgba(124,92,255,.16);color:#b9a8ff;
  align-items:center;justify-content:center;font-size:11px;margin-right:7px;font-family:'Inter',sans-serif}
 .swatches{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
 .sw{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#0e121a}
 .sw .chip{height:44px}
 .sw .meta{padding:8px 10px;font-size:11px;color:var(--muted);line-height:1.5}
 .sw .meta b{display:block;color:var(--text);font-weight:500;font-size:12px}
 table{width:100%;border-collapse:collapse;font-size:12.5px}
 th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #1a2030;vertical-align:middle}
 th{color:var(--muted);font-weight:500;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
 .stage{background:#0b0e15;border:1px solid var(--line);border-radius:16px;padding:20px;display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}
 .stage .col{flex:1 1 220px;min-width:200px}
 .stage .lbl{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#6b7385;margin-bottom:8px}
 /* components */
 .engine{border:1px solid var(--line);background:#0e121a;border-radius:12px;padding:12px 14px}
 .engine.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset;background:linear-gradient(180deg,#1a1533,#0e121a)}
 .engine .name{font-size:14px;font-weight:600}
 .engine .note{font-size:10.5px;color:var(--muted);margin-top:5px;line-height:1.5}
 .badge{display:inline-block;font-size:9.5px;padding:2px 7px;border-radius:99px;margin-top:8px;letter-spacing:.03em;font-family:'Inter',sans-serif}
 .badge.ok{background:rgba(52,211,153,.12);color:var(--ok);border:1px solid rgba(52,211,153,.3)}
 .badge.warn{background:rgba(251,191,36,.12);color:var(--warn);border:1px solid rgba(251,191,36,.3)}
 .badge.err{background:rgba(248,113,113,.12);color:var(--err);border:1px solid rgba(248,113,113,.3)}
 .badge.mute{background:#1a2030;color:var(--muted);border:1px solid var(--line)}
 .voice{border:1px solid var(--line);background:#0e121a;border-radius:10px;padding:9px 12px;font-size:13px;text-align:center}
 .voice.on{border-color:var(--accent2);box-shadow:0 0 0 1px var(--accent2) inset}
 .btn{border:0;border-radius:11px;padding:10px 20px;font-size:14px;font-weight:600;color:#fff;
  background:linear-gradient(135deg,var(--accent),#4f46e5);display:inline-block}
 .btn.ghost{background:none;border:1px solid var(--line);color:var(--accent2);font-weight:500;font-size:12px;padding:6px 11px;border-radius:8px}
 .btn.dis{opacity:.55}
 .ta{border:1px solid var(--line);background:#0e121a;border-radius:12px;padding:11px 13px;font-size:14px;color:#c8cede;min-height:64px}
 .ta:focus,.focusring{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px rgba(124,92,255,.18)}
 .bar{height:3px;background:#1b2130;border-radius:99px;overflow:hidden;margin-top:10px}
 .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),var(--accent2))}
 .state{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:10px;padding:8px 11px;background:#0e121a;margin-bottom:8px}
 .dot{width:7px;height:7px;border-radius:50%;flex:none}
 .dot.q{background:#5b6478}.dot.r{background:var(--warn);animation:p 1.2s infinite}.dot.d{background:var(--ok)}.dot.e{background:var(--err)}
 @keyframes p{50%{opacity:.35}}
 /* wireframes */
 .frame{border:1px solid var(--line);border-radius:14px;background:#0b0e15;padding:14px;position:relative}
 .frame .tag{position:absolute;top:-9px;left:14px;background:var(--bg);padding:0 6px;font-size:10px;color:var(--muted);letter-spacing:.08em;text-transform:uppercase}
 .wf{display:flex;flex-direction:column;gap:9px}
 .wf .box{border:1px dashed #2c3448;border-radius:9px;padding:9px 11px;font-size:11px;color:#93a0b8;background:#0d1119;position:relative}
 .wf .box.solid{border-style:solid;background:#121722}
 .wf .box b{color:#c8d2e6;font-weight:500}
 .wf .box .pin{position:absolute;top:-7px;right:-7px;width:16px;height:16px;border-radius:50%;background:var(--accent);color:#fff;font-size:9px;display:flex;align-items:center;justify-content:center;font-family:'Inter',sans-serif}
 .mobile{width:300px;border:1px solid var(--line);border-radius:26px;padding:12px;background:#0b0e15;margin:0 auto}
 .mobile .notch{width:60px;height:5px;border-radius:99px;background:#232a3a;margin:0 auto 10px}
 .flow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px}
 .flow .n{border:1px solid var(--line);background:#0e121a;border-radius:10px;padding:9px 12px;color:#c8d2e6}
 .flow .n b{display:block;font-size:10px;color:var(--muted);letter-spacing:.06em;text-transform:uppercase;font-weight:500}
 .flow .ar{color:#3b4560}
 footer{margin-top:40px;font-size:11.5px;color:#6b7385;border-top:1px solid #1a2030;padding-top:16px}
 code{font-family:'JetBrains Mono',monospace;font-size:11.5px;background:#161b26;padding:1px 5px;border-radius:5px;color:#b9c4d8}
</style></head><body>
<div class="wrap">

<h1>Myanmar TTS <b>Engine</b> — Design Spec</h1>
<p class="lead">ဒီစာမျက်နှာက app ရဲ့ design ကို ချရေးထားတာ — token, component state, layout, flow။ Live app: <a href="/" style="color:var(--accent2)">/</a></p>

<nav>
 <a href="#principles">Principles</a><a href="#tokens">Tokens</a><a href="#components">Components</a>
 <a href="#screens">Layouts</a><a href="#states">States</a><a href="#flow">Flow</a><a href="#a11y">A11y</a>
</nav>

<section id="principles">
 <div class="sechead"><h2>Design principles</h2><span>why it looks like this</span></div>
 <div class="grid2">
  <div class="card"><h2><span class="num">1</span>Action တစ်ခုတည်း</h2>
   <p>စာမျက်နှာတစ်ခုလုံးမှာ primary button တစ်ခုပဲ (“အသံ ထုတ်မယ်”)။ ကျန်တာအားလုံး ဒီ action ကို ကူညီတဲ့ parameter။</p></div>
  <div class="card"><h2><span class="num">2</span>Engine ကို လိုက်ပြီး ပြောင်း</h2>
   <p>Engine တစ်ခုချင်းရဲ့ စွမ်းရည်က UI မှာ ပေါ်လာတယ် — cloning ရှိမှ upload box၊ speed ရှိမှ slider၊ ဂဏန်းဖတ်ပုံက nara မှသာ။ မသုံးနိုင်တဲ့ control ကို မပြ။</p></div>
  <div class="card"><h2><span class="num">3</span>ချက်ချင်း တုံ့ပြန်</h2>
   <p>Job တင်ပြီးတာနဲ့ progress bar + status စာသား ချက်ချင်းပြ။ ရလာတဲ့အခါ duration, ထုတ်ချိန်, cache ဟုတ်မဟုတ် ပြတယ်။</p></div>
 </div>
</section>

<section id="tokens">
 <div class="sechead"><h2>Design tokens</h2><span>colour · type · radius</span></div>
 <div class="swatches">
  <div class="sw"><div class="chip" style="background:#0a0c11"></div><div class="meta"><b>--bg</b><span class="mono">#0A0C11</span></div></div>
  <div class="sw"><div class="chip" style="background:#12161f"></div><div class="meta"><b>--card</b><span class="mono">#12161F</span></div></div>
  <div class="sw"><div class="chip" style="background:#232a3a"></div><div class="meta"><b>--line</b><span class="mono">#232A3A</span></div></div>
  <div class="sw"><div class="chip" style="background:#e9ecf2"></div><div class="meta"><b>--text</b><span class="mono">#E9ECF2</span></div></div>
  <div class="sw"><div class="chip" style="background:#8b93a7"></div><div class="meta"><b>--muted</b><span class="mono">#8B93A7</span></div></div>
  <div class="sw"><div class="chip" style="background:linear-gradient(135deg,#7c5cff,#4f46e5)"></div><div class="meta"><b>--accent</b><span class="mono">#7C5CFF</span></div></div>
  <div class="sw"><div class="chip" style="background:#22d3ee"></div><div class="meta"><b>--accent-2</b><span class="mono">#22D3EE</span></div></div>
  <div class="sw"><div class="chip" style="background:#34d399"></div><div class="meta"><b>--ok</b><span class="mono">#34D399</span></div></div>
  <div class="sw"><div class="chip" style="background:#fbbf24"></div><div class="meta"><b>--warn</b><span class="mono">#FBBF24</span></div></div>
  <div class="sw"><div class="chip" style="background:#f87171"></div><div class="meta"><b>--error</b><span class="mono">#F87171</span></div></div>
 </div>
 <div class="card" style="margin-top:14px">
  <table>
   <tr><th>Token</th><th>Value</th><th>သုံးတဲ့နေရာ</th></tr>
   <tr><td class="mono">type/h1</td><td class="mono">26 / 700 / -.02em</td><td>App title</td></tr>
   <tr><td class="mono">type/section</td><td class="mono">12.5 / 500 / uppercase</td><td>“Engine”, “Voice”, “Text”</td></tr>
   <tr><td class="mono">type/body</td><td class="mono">14–16 / 400 / 1.75</td><td>မြန်မာစာသား (Noto Sans Myanmar)</td></tr>
   <tr><td class="mono">type/meta</td><td class="mono">11–13 / 400 / muted</td><td>license badge, duration, note</td></tr>
   <tr><td class="mono">radius</td><td class="mono">16 / 12 / 11 / 99</td><td>card / inner box / button / pill</td></tr>
   <tr><td class="mono">space</td><td class="mono">4 · 8 · 12 · 18 · 24 · 40</td><td>ရိုးရိုး 4px grid</td></tr>
  </table>
 </div>
</section>

<section id="components">
 <div class="sechead"><h2>Components &amp; states</h2><span>default · selected · busy · error</span></div>
 <div class="stage">
  <div class="col"><div class="lbl">Engine card</div>
   <div class="engine" style="margin-bottom:10px"><div class="name">Nara Mini v1</div>
    <div class="note">Kokoro ONNX · 0.5s / 3s audio</div><span class="badge ok">Apache-2.0 · commercial OK</span></div>
   <div class="engine on"><div class="name">F5-TTS Burmese v2</div>
    <div class="note">Clones 3–5s reference audio</div><span class="badge warn">CC BY-NC 4.0 · non-commercial</span></div>
  </div>
  <div class="col"><div class="lbl">Voice chip</div>
   <div style="display:flex;gap:8px;margin-bottom:12px"><div class="voice on" style="flex:1">Shoon</div><div class="voice" style="flex:1">Thazin</div></div>
   <div class="lbl">Primary button</div>
   <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><span class="btn">အသံ ထုတ်မယ်</span><span class="btn dis">ထုတ်လုပ်နေသည်…</span></div>
   <div class="lbl">Secondary / download</div>
   <span class="btn ghost">WAV ဒေါင်းလုပ်</span>
  </div>
  <div class="col"><div class="lbl">Input (default · focus)</div>
   <div class="ta" style="margin-bottom:10px">မင်္ဂလာပါ။ ဒီအသံက…</div>
   <div class="ta focusring" style="margin-bottom:12px">focus state — 3px accent ring</div>
   <div class="lbl">Progress</div>
   <div class="bar"><i style="width:45%"></i></div>
  </div>
 </div>
</section>

<section id="states">
 <div class="sechead"><h2>Job states</h2><span>queued → running → done / error</span></div>
 <div class="grid2">
  <div class="card">
   <div class="state"><span class="dot q"></span>queued — “တန်းစီနေသည်…”</div>
   <div class="state"><span class="dot r"></span>running — “ထုတ်လုပ်နေသည်…” <span class="mono" style="margin-left:auto">45%</span></div>
   <div class="state"><span class="dot d"></span>done — audio 7.28s · 2.16s · cache <span class="badge mute" style="margin:0 0 0 auto">hit</span></div>
   <div class="state" style="margin-bottom:0"><span class="dot e"></span>error — “reference audio လိုအပ်သည်”</div>
  </div>
  <div class="card"><h2>အခြေအနေ စည်းမျဉ်း</h2>
   <p>1. Button ကို request တင်ချိန်း disable လုပ်တယ်၊ error ဖြစ်ရင် ပြန်ဖွင့်တယ်။<br>
      2. Progress bar ကို job state နဲ့ ချိန်တယ် (queued 8% → running 45% → done 100%)။<br>
      3. Error ကို ဘယ်တော့မှ alert() မသုံးဘဲ inline meta line မှာ ပြ။<br>
      4. Cache hit ဖြစ်ရင် “cache မှ” လို့ ပြ — user က ဘာကြောင့် မြန်တာလဲ သိရအောင်။</p></div>
 </div>
</section>

<section id="screens">
 <div class="sechead"><h2>Layouts</h2><span>desktop · mobile</span></div>
 <div class="grid2">
  <div class="frame"><div class="tag">Desktop · 900px max</div>
   <div class="wf">
    <div class="box solid"><b>Header</b> — title + engine loaded count<span class="pin">1</span></div>
    <div class="box solid"><b>Engine</b> — 2 cards, selected က accent border<span class="pin">2</span></div>
    <div class="box solid"><b>Voice</b> — chips grid · cloning box (f5 မှသာ)<span class="pin">3</span></div>
    <div class="box solid"><b>Text</b> — textarea + options row + primary button<span class="pin">4</span></div>
    <div class="box solid"><b>Result</b> — progress · audio player · meta · download<span class="pin">5</span></div>
    <div class="box solid"><b>Recent</b> — session history (voice · dur · replay)<span class="pin">6</span></div>
    <div class="box"><b>Footer</b> — license / attribution (တရားဝင် လိုအပ်ချက်)</div>
   </div>
  </div>
  <div>
   <div class="mobile">
    <div class="notch"></div>
    <div class="wf">
     <div class="box solid" style="font-size:10px"><b>Myanmar TTS</b></div>
     <div class="box" style="font-size:10px">engine cards → ဈေးလိုက် (stack)</div>
     <div class="box" style="font-size:10px">voice chips 2×2</div>
     <div class="box solid" style="font-size:10px;min-height:56px"><b>Text</b><br>textarea · full width</div>
     <div class="box solid" style="font-size:10px;text-align:center;color:#dcd3ff">အသံ ထုတ်မယ် (full width)</div>
     <div class="box" style="font-size:10px">player · meta</div>
    </div>
   </div>
   <div class="card" style="margin-top:14px"><h2>Responsive စည်းမျဉ်း</h2>
    <p>· <code>&lt;640px</code> — engine card နှစ်ခု ဈေးလိုက်၊ primary button full width၊ options row wrap။<br>
       · <code>&lt;420px</code> — voice chip 2 column၊ padding 16px။<br>
       · Touch target အနည်းဆုံး 44×44px။</p></div>
  </div>
 </div>
</section>

<section id="flow">
 <div class="sechead"><h2>Interaction flow</h2><span>UI → API → engine</span></div>
 <div class="card">
  <div class="flow">
   <div class="n"><b>UI</b>textarea + engine/voice</div><span class="ar">→</span>
   <div class="n"><b>POST</b>/v1/jobs</div><span class="ar">→</span>
   <div class="n"><b>Queue</b>worker 1 ခု</div><span class="ar">→</span>
   <div class="n"><b>Cache</b>hit? → ချက်ချင်းပြန်</div><span class="ar">→</span>
   <div class="n"><b>Engine</b>nara / f5</div><span class="ar">→</span>
   <div class="n"><b>GET</b>/v1/jobs/{id}/audio</div>
  </div>
  <p style="color:var(--muted);font-size:12.5px;margin:14px 0 0;line-height:1.7">
   UI က job တင်ပြီး 700ms တစ်ခါ poll လုပ်တယ်။ ရလာတဲ့ wav ကို <code>blob:</code> URL နဲ့ player ထဲ ထည့်တယ် — server မှာ file မသိမ်းဘဲ
   ဒေါင်းလုပ်လည်း ရတယ်။ Cloning (f5) ကတော့ multipart နဲ့ တိုက်ရိုက် ပို့တယ်။
  </p>
 </div>
</section>

<section id="a11y">
 <div class="sechead"><h2>Accessibility &amp; i18n</h2><span>မဖြစ်မနေ</span></div>
 <div class="grid2">
  <div class="card"><h2>Contrast</h2>
   <p>စာသား <code>#E9ECF2</code> က <code>#0A0C11</code> ပေါ်မှာ ~15:1၊ muted စာသား ~5.6:1 — WCAG AA ကျော်တယ်။
   Accent ခလုတ်စာသား အဖြူက gradient ပေါ်မှာ ≥4.5:1။</p></div>
  <div class="card"><h2>Keyboard &amp; motion</h2>
   <p>Engine/voice က <code>&lt;button&gt;</code> တွေမို့ Tab + Enter ရ။ Focus ring ကို <code>:focus-visible</code> နဲ့ ပြ။
   <code>prefers-reduced-motion</code> မှာ pulse animation ကို ပိတ်။</p></div>
  <div class="card"><h2>မြန်မာစာ</h2>
   <p>Noto Sans Myanmar ကို webfont အဖြစ် ထည့်ထားတယ် (မရှိရင် လေးထပ်ကွက် ပြတယ်)။ line-height 1.75 —
   အပေါ်အောက် သင်္ကေတတွေ မထိစေဖို့။ စာလုံးရေ counter က 2000 မှာ ရပ်။</p></div>
  <div class="card"><h2>ဘာသာစကား ရောစပ်</h2>
   <p>မြန်မာ + English ရောထားတဲ့ စာသားကို တစ်ကြောင်းတည်း ရိုက်နိုင်တယ် — model ကိုယ်တိုင် ခွဲဖတ်တယ်။
   UI label တွေ မြန်မာ၊ technical term (engine, steps, cache) ကို English ထားတယ်။</p></div>
 </div>
</section>

<footer>
 Myanmar TTS Engine · design spec v1.0 · tokens နဲ့ component တွေက <code>myanmar_tts/service/ui.py</code> ထဲက တကယ့် CSS နဲ့ တူတယ်။<br>
 Engines: Nara Mini v1 (Apache-2.0) · F5-TTS Burmese v2 (CC BY-NC 4.0).
</footer>
</div></body></html>"""
