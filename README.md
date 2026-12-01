# Myanmar TTS Engine

A small, production-shaped text-to-speech application for Burmese (with English
mixed in). Two engines sit behind one interface:

| Engine | Voices | Cloning | License | CPU speed |
| --- | --- | --- | --- | --- |
| `nara` — Nara Mini v1 (Kokoro/ONNX) | shoon, thazin, ko-banyar, htet-myat | no | Apache-2.0 (commercial OK) | ~0.5 s compute per 3 s audio |
| `f5` — F5-TTS Burmese v2 | default | yes, 3–5 s reference audio | CC BY-NC 4.0 (non-commercial) | minutes per sentence |

Both output 24 kHz mono WAV.

## Features

- One HTTP API and one web UI over every engine, with per-engine capabilities
  (voices, cloning, speed) advertised through `GET /v1/engines`.
- Lazy model loading, disk cache keyed on request + reference-audio content,
  background job queue for long synthesis, optional API key.
- CLI (`myanmar-tts say`, `voices`, `serve`) and a Dockerfile.

## Layout

```
myanmar_tts/
  types.py            Voice / EngineInfo / SynthOptions
  audio.py            WAV encoding
  cache.py            content-addressed audio cache
  jobs.py             in-process job queue
  engines/
    base.py           BaseEngine ABC (load / synthesize / validate)
    nara.py           Nara Mini v1 adapter
    f5.py             F5-TTS adapter (adds the soundfile WAV shim)
    __init__.py       registry, lazy instantiation
  service/
    app.py            FastAPI app factory + endpoints
    ui.py             single-page UI
  cli.py
nara/                 ONNX runner for the Nara voices (model in nara/model)
tests/
```

## Quickstart

```bash
pip install -e ".[nara,dev]"          # nara engine + tests
pip install -e ".[f5]"                # optional: F5 engine (pulls torch)

# Nara ONNX weights (~726 MB, ONNX only)
python - <<'EOF'
from huggingface_hub import snapshot_download
snapshot_download("YeeNyunn/nara-mini-v1", local_dir="nara/model",
                  allow_patterns=["onnx/*", "frontend/*", "*.json", "LICENSE", "NOTICE"])
EOF

myanmar-tts voices
myanmar-tts say "မင်္ဂလာပါ" --engine nara --voice shoon -o out.wav
myanmar-tts serve --port 8000 --preload nara
```

Open <http://localhost:8000/> for the UI, <http://localhost:8000/design> for the
design spec (tokens, component states, layouts, flow) and
<http://localhost:8000/docs> for the generated API docs.

Python 3.13 note: `misaki==0.9.4` pins `<3.13`. Install it with
`pip install --ignore-requires-python "misaki==0.9.4" num2words`; the English
G2P path only needs its eSpeak fallback, which works there.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/engines` | engines, voices and capabilities |
| GET | `/v1/health` | loaded engines, cache and job stats |
| POST | `/v1/synthesize` | JSON request → `audio/wav` |
| POST | `/v1/synthesize/clone` | multipart: text + reference audio → `audio/wav` |
| POST | `/v1/jobs` | queue a synthesis, returns a job |
| GET | `/v1/jobs/{id}` | job status |
| GET | `/v1/jobs/{id}/audio` | finished audio |

```bash
curl -X POST localhost:8000/v1/synthesize -H 'Content-Type: application/json' \
  -d '{"text":"မင်္ဂလာပါ","engine":"nara","voice":"thazin"}' -o out.wav

curl -X POST localhost:8000/v1/synthesize/clone \
  -F text="မင်္ဂလာပါ" -F engine=f5 -F steps=16 \
  -F ref_text="reference transcript" -F ref_audio=@my_voice.wav -o cloned.wav
```

Responses carry `X-Duration` and `X-Cache: hit|miss`.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `MYANMAR_TTS_PRELOAD` | empty | comma separated engine ids to load at startup |
| `MYANMAR_TTS_CACHE` | `.cache/tts` | audio cache directory |
| `MYANMAR_TTS_CONCURRENCY` | `2` | parallel synthesis slots |
| `MYANMAR_TTS_MAX_CHARS` | `2000` | request length limit |
| `MYANMAR_TTS_API_KEY` | unset | when set, `/v1/*` requires `X-API-Key` |
| `NARA_MODEL_DIR` | `nara/model` | Nara ONNX + frontend directory |

## Adding an engine

```python
from myanmar_tts.engines.base import BaseEngine
from myanmar_tts.types import EngineInfo, SynthOptions, Voice

class MyEngine(BaseEngine):
    info = EngineInfo(
        id="mine", label="My engine", license="MIT", commercial_use=True,
        supports_cloning=False, supports_speed=False,
        voices=(Voice("default", "Default"),),
    )

    def load(self): self._model = ...

    def synthesize(self, text: str, opts: SynthOptions): ...  # -> float32 @ 24 kHz
```

Register it in `myanmar_tts/engines/__init__.py`; the API, UI, CLI, cache and
job queue pick it up automatically.

## Myanmar TTS App app (`recap/`)

A separate web app for movie-recap narration: Get Started (access request),
Payment dashboard (credits + invoices), Speaker studio (the actual TTS), Docs
and About. Dark purple neon glassmorphism, mobile bottom navigation.

```bash
export RECAP_SECRET=$(openssl rand -hex 32)
export TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... TELEGRAM_WEBHOOK_SECRET=...
export TURNSTILE_SITE_KEY=... TURNSTILE_SECRET=...
python -m recap.build                      # minify + string-encode the client bundle
uvicorn recap.main:app --port 8001         # engine stays on RECAP_ENGINE_URL
```

| Path | Purpose |
| --- | --- |
| `/` | Landing page |
| `/start` | Access request + Turnstile + live status |
| `/studio` | Speaker studio (render, play, scrub, download WAV) |
| `/dashboard` | Credits, plans, checkout, invoices, usage |
| `/docs`, `/about` | Documentation and product notes |

Operator control: every request is posted to Telegram with Accept / Reject
inline buttons; the webhook at `/api/telegram/webhook` verifies
`X-Telegram-Bot-Api-Secret-Token` and flips the user between `pending`,
`approved` and `rejected`. Without a bot token, cards go to a local outbox and
`RECAP_DEV_TOOLS=1` exposes `/api/dev/outbox` plus `/api/dev/decide/{id}`.

Credits: 1 credit per 100 characters, charged on `/api/speak`. Payments are a
simulated provider in `/api/orders/{id}/checkout`; swap that block for a real
gateway (Stripe, KBZPay, WavePay) and keep the "mark paid then credit" shape.

Code protection (`python -m recap.build`): comments stripped, whitespace
collapsed, and every string literal replaced by an XOR + base64 payload decoded
at runtime. Responses carry a strict CSP, `X-Frame-Options: DENY` and
`Cache-Control: no-store`, and no source maps are produced. Client code can
never be made truly unreadable, so credits, approvals and payment state are all
enforced server-side; for binary distribution use Nuitka or PyInstaller.

## Android APK

`dist/myanmar-tts-1.0.apk` is a signed release build (minSdk 24, target 34,
`app.myanmartts`). It is a thin client: a WebView shell around the web UI, so it
needs network access to a running engine server.

The server URL is compiled in through `buildConfigField DEFAULT_SERVER_URL`
(`android/app/build.gradle`); it can be changed at runtime with the gear button
in the top-right corner, or from the prompt shown when the first load fails.

```bash
# JDK 17 + Android SDK 34 required
cd android
echo "sdk.dir=$ANDROID_HOME" > local.properties
gradle assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
gradle assembleRelease   # signed when android/keystore.properties exists
```

Signing reads `storeFile`, `storePassword`, `keyAlias` and `keyPassword` from
`android/keystore.properties` (gitignored). Without that file the release APK is
built unsigned.

On-device inference is not implemented yet: it would need onnxruntime-android
plus a Kotlin port of the G2P frontend, so synthesis still happens on the server.

## Docker

```bash
docker build -t myanmar-tts .
docker run -p 8000:8000 -v $PWD/nara/model:/models/nara myanmar-tts
```

The model directory is mounted rather than baked into the image.

## Account worker (`worker/`)

Cloudflare Worker that owns sign-up, e-mail verification and sessions for
Myanmar TTS App. It runs on Workers only — D1 for storage, KV for throttling —
with no external auth service.

```
worker/
  wrangler.jsonc        D1 (TTS_DB) + KV (TTS_KV) bindings
  migrations/0001_auth.sql
  src/index.js          router + handlers
  src/crypto.js         PBKDF2-SHA256 (100k, the Workers ceiling), sessions, codes
  src/email-check.js    MX lookup over DNS-over-HTTPS, disposable blocklist
  src/mail.js           Resend delivery
  src/ui.js             register / verify / sign-in page
  test/auth.test.mjs    8 node:test cases
```

### Proving a Gmail address is real

No API can tell you whether a specific Gmail mailbox exists, so the worker
layers three checks:

1. **MX lookup** (`domainAcceptsMail`) — the domain must publish MX (or A)
   records. Catches typos and dead domains instantly, for free.
2. **Delivered code** — a 6-digit code is e-mailed and must come back within
   10 minutes (5 attempts, hashed at rest). Only a real, reachable mailbox
   can complete this.
3. **Google sign-in** (optional) — `GET /auth/google` returns an address
   Google has already verified, so no mail is needed at all.

`REQUIRE_GMAIL=1` restricts registration to `gmail.com` / `googlemail.com`.
Disposable domains are always rejected.

### Routes

| Route | Purpose |
|---|---|
| `GET /` | register / verify / sign-in page |
| `POST /api/auth/register` | validate e-mail, hash password, send code |
| `POST /api/auth/verify` | redeem code, start session |
| `POST /api/auth/resend` | new code (3 per 10 min) |
| `POST /api/auth/login` | password sign-in |
| `POST /api/auth/logout` | clear session |
| `GET /api/auth/me` | current user |
| `GET /auth/google` | Google OAuth start / callback |
| `GET /api/health` | D1, mail, Google, Turnstile status |

### Telegram admin bot

Every verified registration pings the admins with **✅ လက်ခံ / ❌ ငြင်းပယ် / 🗑 ပျက်ဖျက်**
buttons. Approving flips the account to `active`; rejecting or deleting revokes
its sessions immediately.

Menu (`/start`):

```
👥 Active Users   ⏳ Pending
📊 Stats          ℹ️ Help
```

| Command | Result |
|---|---|
| `/start`, `/menu` | inline keyboard menu |
| `/users` | active users |
| `/pending` | registrations waiting for approval |
| `/stats` | counts per status plus 5-minute online count |

A row looks like:

```
1. 🟢 @aung · 2026-12-01 · aung@gmail.com · ✅ active
```

`🟢` means the account was seen in the last 5 minutes, `⚪` means offline.
Statuses: `pending → active | rejected | deleted`.

Secrets:

```bash
npx wrangler secret put TELE_BOT_TOKEN          # or TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID        # admin chat ids, comma separated
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

Register the webhook once after deploying — nothing happens automatically:

```bash
curl -X POST https://tts.amkyaw-dev.workers.dev/api/telegram/setup \
  -H "x-telegram-bot-api-secret-token: $TELEGRAM_WEBHOOK_SECRET"
```

Inspect it:

```bash
curl https://tts.amkyaw-dev.workers.dev/api/telegram/status
```

`POST /api/telegram/setup` is the only thing that calls `setWebhook`, so the bot
never moves on its own; `DEV_MODE=1` never points the real bot at localhost.

Only chat ids listed in `TELEGRAM_CHAT_ID` / `TELEGRAM_ADMIN_IDS` can use the
bot; everything else gets a refusal.

### Setup

```bash
cd worker
npm install
npx wrangler d1 migrations apply TTS_DB --remote
# Admin account (free access, skips payment):
#   curl -X POST $WORKER/api/admin/bootstrap \
#        -H "x-telegram-bot-api-secret-token: $TELEGRAM_WEBHOOK_SECRET" \
#        -H 'content-type: application/json' \
#        -d '{"email":"you@gmail.com","password":"..."}'
# KPay QR: drop the image at worker/public/payment/kpay/kpay.png and redeploy.
# or let the Worker create its own tables when the token lacks D1 permission:
#   curl -X POST https://tts.amkyaw-dev.workers.dev/api/admin/migrate

npx wrangler secret put RESEND_API_KEY      # verification mail
npx wrangler secret put TURNSTILE_SECRET    # optional captcha
npx wrangler secret put GOOGLE_CLIENT_ID    # optional Google sign-in
npx wrangler secret put GOOGLE_CLIENT_SECRET

npx wrangler deploy
```

Local run: `npx wrangler dev --var DEV_MODE:1` — without a mail provider the
code is returned as `dev_code` instead of being sent. Tests: `npm test`.

## Licenses and attribution

- Nara Mini v1 — Apache-2.0. Redistribution requires the LICENSE and NOTICE
  files; attribution: *Uses Nara Mini v1 by Nara contributors, a Kokoro-based
  Burmese and English speech model. https://naraaudio.app —
  https://huggingface.co/YeeNyunn/nara-mini-v1*
- F5-TTS Burmese v2 — CC BY-NC 4.0, non-commercial only.
- English phonemization uses Misaki and its eSpeak dependency, which keep their
  own licenses.
