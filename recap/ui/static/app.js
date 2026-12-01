(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var page = document.body.getAttribute("data-page");

  function toast(message, isError) {
    var el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.className = "toast on" + (isError ? " err" : "");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.className = "toast"; }, 3200);
  }

  function api(path, options) {
    var opts = options || {};
    opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    opts.credentials = "same-origin";
    return fetch(path, opts).then(function (res) {
      var type = res.headers.get("content-type") || "";
      if (type.indexOf("application/json") === -1) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res;
      }
      return res.json().then(function (body) {
        if (!res.ok) {
          var detail = body && body.detail ? body.detail : "HTTP " + res.status;
          var err = new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
          err.status = res.status;
          throw err;
        }
        return body;
      });
    });
  }

  function money(cents) {
    return "$" + (cents / 100).toFixed(2);
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  /* ---------------------------------------------------------------- start */
  function initStart() {
    var form = $("accessForm");
    var chip = $("statusChip");
    var text = $("statusText");
    var submit = $("accessSubmit");

    function paint(status, note) {
      if (!chip) return;
      chip.className = "chip " + (status || "idle");
      chip.textContent = status || "no request";
      if (note) text.textContent = note;
    }

    function poll(tries) {
      api("/api/access/status").then(function (body) {
        paint(body.status, body.status === "approved"
          ? "Approve ဖြစ်ပါပြီ — Studio နဲ့ Billing ကို ဝင်လို့ရပါပြီ။"
          : body.status === "rejected"
            ? "Operator က ငြင်းပယ်ထားပါတယ်။ အကြောင်းပြချက်အတွက် ဆက်သွယ်ပါ။"
            : "Operator ဆီ ပို့ထားပါတယ်။ Telegram မှာ Accept နှိပ်တာနဲ့ ဒီမှာ ပြောင်းလာမယ်။");
        if (body.status === "pending" && tries > 0) setTimeout(function () { poll(tries - 1); }, 4000);
      }).catch(function () { paint("idle"); });
    }

    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var data = new FormData(form);
        var payload = {
          name: data.get("name") || "",
          email: data.get("email") || "",
          note: data.get("note") || "",
          turnstile: null
        };
        if (window.turnstile) {
          try { payload.turnstile = window.turnstile.getResponse(); } catch (e) { payload.turnstile = null; }
        }
        submit.disabled = true;
        submit.textContent = "Sending…";
        api("/api/access", { method: "POST", body: JSON.stringify(payload) }).then(function (body) {
          toast("Request sent — waiting for operator");
          paint(body.status, "Operator ဆီ ပို့ထားပါတယ်။ Status ကို 4 စက္ကန့်တစ်ခါ စစ်နေပါတယ်။");
          poll(20);
        }).catch(function (err) {
          toast(err.message, true);
          if (window.turnstile) { try { window.turnstile.reset(); } catch (e) {} }
        }).then(function () {
          submit.disabled = false;
          submit.textContent = "Request access";
        });
      });
      poll(3);
    }
  }

  /* ------------------------------------------------------------ dashboard */
  function initDashboard() {
    var grid = $("planGrid");
    var creditValue = $("creditValue");
    var accountChip = $("accountChip");
    var accountEmail = $("accountEmail");
    var invoiceBody = $("invoiceTable").querySelector("tbody");
    var usageList = $("usageList");
    var plans = [];

    function gate(reason) {
      creditValue.textContent = "—";
      accountChip.className = "chip rejected";
      accountChip.textContent = reason;
      grid.innerHTML = '<article class="glass card plan"><h3>Access needed</h3>' +
        '<p>Billing ကို သုံးဖို့ operator approve လိုပါတယ်။ Get Started မှာ request တင်ပါ။</p>' +
        '<a class="btn primary" href="/start">Get Started</a></article>';
    }

    function renderPlans() {
      grid.innerHTML = "";
      plans.forEach(function (plan) {
        var card = document.createElement("article");
        card.className = "glass card plan" + (plan.featured ? " featured" : "");
        var perks = plan.perks.map(function (p) { return "<li>" + p + "</li>"; }).join("");
        card.innerHTML =
          (plan.featured ? '<span class="badge">most popular</span>' : "") +
          "<h3>" + plan.name + "</h3>" +
          '<div class="price">' + money(plan.price_cents) +
          " <small>/ " + plan.credits.toLocaleString() + " credits</small></div>" +
          '<p class="muted">' + plan.blurb + "</p>" +
          '<ul class="perks">' + perks + "</ul>";
        var button = document.createElement("button");
        button.className = "btn " + (plan.featured ? "primary" : "glass");
        button.textContent = "Buy " + plan.name;
        button.addEventListener("click", function () {
          button.disabled = true;
          button.textContent = "Processing…";
          api("/api/orders", { method: "POST", body: JSON.stringify({ plan_id: plan.id }) })
            .then(function (order) {
              return api("/api/orders/" + order.id + "/checkout", { method: "POST" });
            })
            .then(function (result) {
              toast("Paid — " + result.credits + " credits on the account");
              load();
            })
            .catch(function (err) { toast(err.message, true); })
            .then(function () {
              button.disabled = false;
              button.textContent = "Buy " + plan.name;
            });
        });
        card.appendChild(button);
        grid.appendChild(card);
      });
    }

    function renderMe(me) {
      creditValue.textContent = me.credits.toLocaleString();
      accountChip.className = "chip approved";
      accountChip.textContent = "approved";
      accountEmail.textContent = me.email;

      if (me.orders.length) {
        invoiceBody.innerHTML = me.orders.map(function (o) {
          return "<tr><td>" + o.id + "</td><td>" + o.plan_id + "</td><td>" + money(o.amount_cents) +
            "</td><td>" + (o.status === "paid" ? '<span class="chip approved">paid</span>'
              : '<span class="chip pending">' + o.status + "</span>") + "</td></tr>";
        }).join("");
      } else {
        invoiceBody.innerHTML = '<tr><td colspan="4" class="muted">No invoices yet.</td></tr>';
      }

      if (me.usage.length) {
        usageList.innerHTML = me.usage.map(function (u) {
          var when = new Date(u.created_at * 1000).toLocaleString();
          return "<li><b>" + u.voice + "</b><span>" + u.chars + " chars · " + u.credits +
            " cr · " + (u.seconds || 0).toFixed(2) + "s</span><span class=\"muted\">" + when + "</span></li>";
        }).join("");
      } else {
        usageList.innerHTML = '<li class="muted">Nothing rendered yet.</li>';
      }
    }

    function load() {
      api("/api/me").then(renderMe).catch(function (err) {
        gate(err.status === 403 ? "not approved" : "sign in");
      });
    }

    api("/api/plans").then(function (body) {
      plans = body;
      renderPlans();
      load();
    }).catch(function (err) { toast(err.message, true); });
  }

  /* --------------------------------------------------------------- studio */
  function initStudio() {
    var script = $("script");
    var charCount = $("charCount");
    var costHint = $("costHint");
    var voiceGrid = $("voiceGrid");
    var speed = $("speed");
    var speedLabel = $("speedLabel");
    var speaker = $("speakerBtn");
    var sIcon = $("sIcon");
    var deckState = $("deckState");
    var deckMeta = $("deckMeta");
    var playBtn = $("playBtn");
    var scrubFill = $("scrubFill");
    var tCur = $("tCur");
    var tDur = $("tDur");
    var downloadBtn = $("downloadBtn");
    var wave = $("wave");
    var hint = $("studioHint");

    var state = {
      voice: "shoon", busy: false, audio: null, url: null,
      ctx: null, analyser: null, data: null, raf: 0, credits: null
    };

    var audio = new Audio();
    audio.preload = "auto";

    function setState(label, cls) {
      deckState.textContent = label;
      deckState.className = "chip " + (cls || "");
    }

    function cost() {
      var chars = script.value.trim().length;
      return Math.max(1, Math.ceil(chars / 100));
    }

    function syncCounters() {
      var chars = script.value.trim().length;
      charCount.textContent = chars;
      costHint.textContent = cost() + " credit" + (cost() > 1 ? "s" : "");
    }

    function renderVoices(voices) {
      voiceGrid.innerHTML = "";
      voices.forEach(function (voice) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "voicebtn" + (voice.id === state.voice ? " on" : "");
        button.textContent = voice.label;
        button.addEventListener("click", function () {
          state.voice = voice.id;
          Array.prototype.forEach.call(voiceGrid.children, function (child) {
            child.className = "voicebtn" + (child.textContent === voice.label ? " on" : "");
          });
          $("voiceMeta").textContent = voice.engine + " · 24 kHz";
        });
        voiceGrid.appendChild(button);
      });
    }

    function drawWave() {
      var ctx2d = wave.getContext("2d");
      var width = wave.width = wave.clientWidth * (window.devicePixelRatio || 1);
      var height = wave.height = 72 * (window.devicePixelRatio || 1);
      ctx2d.clearRect(0, 0, width, height);
      var bars = 56;
      var gap = width / bars;
      var mid = height / 2;
      var levels = null;
      if (state.analyser) {
        state.analyser.getByteFrequencyData(state.data);
        levels = state.data;
      }
      for (var i = 0; i < bars; i++) {
        var value = 0.12;
        if (levels) {
          value = Math.max(0.06, levels[Math.floor(i * levels.length / bars)] / 255);
        } else {
          value = 0.1 + 0.05 * Math.sin(i * 0.6);
        }
        var h = Math.max(2, value * height * 0.92);
        var x = i * gap + gap * 0.22;
        var w = gap * 0.56;
        var gradient = ctx2d.createLinearGradient(0, mid - h / 2, 0, mid + h / 2);
        gradient.addColorStop(0, "#22d3ee");
        gradient.addColorStop(0.5, "#a855f7");
        gradient.addColorStop(1, "#7c3aed");
        ctx2d.fillStyle = gradient;
        ctx2d.globalAlpha = state.audio && !audio.paused ? 1 : 0.42;
        ctx2d.beginPath();
        if (ctx2d.roundRect) ctx2d.roundRect(x, mid - h / 2, w, h, w / 2);
        else ctx2d.rect(x, mid - h / 2, w, h);
        ctx2d.fill();
      }
      ctx2d.globalAlpha = 1;
    }

    function loop() {
      drawWave();
      if (state.audio && !audio.paused) state.raf = requestAnimationFrame(loop);
    }

    function attachAnalyser() {
      if (state.ctx || !window.AudioContext) return;
      try {
        state.ctx = new AudioContext();
        var source = state.ctx.createMediaElementSource(audio);
        state.analyser = state.ctx.createAnalyser();
        state.analyser.fftSize = 128;
        state.data = new Uint8Array(state.analyser.frequencyBinCount);
        source.connect(state.analyser);
        state.analyser.connect(state.ctx.destination);
      } catch (e) {
        state.ctx = null;
        state.analyser = null;
      }
    }

    function syncTransport() {
      var duration = audio.duration || 0;
      var current = audio.currentTime || 0;
      tCur.textContent = fmtTime(current);
      tDur.textContent = fmtTime(duration);
      scrubFill.style.width = duration ? (current / duration * 100) + "%" : "0%";
      var playing = !audio.paused && !audio.ended && duration > 0;
      sIcon.textContent = playing ? "❚❚" : "▶";
      playBtn.textContent = playing ? "❚❚" : "▶";
      speaker.className = "speaker" + (playing ? " playing" : "") + (state.busy ? " busy" : "");
      if (playing) setState("playing", "approved");
      else if (state.busy) setState("rendering", "pending");
      else if (state.audio) setState("ready", "approved");
      else setState("idle", "idle");
      if (!playing) {
        cancelAnimationFrame(state.raf);
        drawWave();
      }
    }

    function generate() {
      var text = script.value.trim();
      if (!text) { toast("စာသား ရိုက်ပါ", true); return; }
      state.busy = true;
      speaker.disabled = true;
      setState("rendering", "pending");
      hint.textContent = "Engine က အသံ ထုတ်နေသည်… (nara · CPU)";
      var started = performance.now();
      fetch("/api/speak", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text, voice: state.voice, speed: parseFloat(speed.value) })
      }).then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            var detail = body.detail || ("HTTP " + res.status);
            var err = new Error(detail);
            err.status = res.status;
            throw err;
          });
        }
        state.credits = res.headers.get("X-Credits-Left");
        return res.blob();
      }).then(function (blob) {
        if (state.url) URL.revokeObjectURL(state.url);
        state.url = URL.createObjectURL(blob);
        state.audio = true;
        audio.src = state.url;
        downloadBtn.disabled = false;
        var secs = ((performance.now() - started) / 1000).toFixed(2);
        hint.textContent = "Render " + secs + "s · credits left " + (state.credits || "—");
        deckMeta.textContent = "credits " + (state.credits || "—");
        attachAnalyser();
        if (state.ctx && state.ctx.state === "suspended") state.ctx.resume();
        audio.play().then(function () { loop(); }).catch(function () {});
      }).catch(function (err) {
        if (err.status === 402) {
          toast("Credit မလုံလောက်ပါ — Billing မှာ ထပ်ဝယ်ပါ", true);
          hint.innerHTML = 'Credit ကုန်နေပါတယ်။ <a class="link" href="/dashboard">Billing</a> မှာ ထပ်ဝယ်ပါ။';
        } else if (err.status === 403 || err.status === 401) {
          toast("Access approve မဖြစ်သေးပါ — Get Started", true);
          setTimeout(function () { location.href = "/start"; }, 900);
        } else {
          toast(err.message, true);
        }
        setState("error", "rejected");
      }).then(function () {
        state.busy = false;
        speaker.disabled = false;
        syncTransport();
      });
    }

    function toggle() {
      if (state.busy) return;
      if (!state.audio) { generate(); return; }
      if (audio.paused) {
        attachAnalyser();
        if (state.ctx && state.ctx.state === "suspended") state.ctx.resume();
        audio.play().then(function () { loop(); }).catch(function () {});
      } else {
        audio.pause();
      }
    }

    speaker.addEventListener("click", toggle);
    playBtn.addEventListener("click", toggle);
    script.addEventListener("input", syncCounters);
    speed.addEventListener("input", function () { speedLabel.textContent = parseFloat(speed.value).toFixed(2) + "×"; });
    audio.addEventListener("timeupdate", syncTransport);
    audio.addEventListener("play", function () { loop(); syncTransport(); });
    audio.addEventListener("pause", syncTransport);
    audio.addEventListener("ended", function () {
      audio.currentTime = 0;
      syncTransport();
    });
    downloadBtn.addEventListener("click", function () {
      if (!state.url) return;
      var link = document.createElement("a");
      link.href = state.url;
      link.download = "recap-" + state.voice + ".wav";
      document.body.appendChild(link);
      link.click();
      link.remove();
    });
    document.addEventListener("keydown", function (event) {
      if (event.code === "Space" && event.target.tagName !== "TEXTAREA") {
        event.preventDefault();
        toggle();
      }
    });
    window.addEventListener("resize", drawWave);

    syncCounters();
    drawWave();
    api("/api/voices").then(renderVoices).catch(function () {});
    api("/api/session").then(function (session) {
      deckMeta.textContent = session.status === "approved"
        ? "credits " + session.credits
        : "not approved";
    }).catch(function () {});
  }

  if (page === "start") initStart();
  if (page === "dashboard") initDashboard();
  if (page === "studio") initStudio();
})();
