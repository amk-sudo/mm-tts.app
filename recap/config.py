import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent

APP_NAME = "Myanmar TTS App"
APP_TAGLINE = "Movie recap narration, rendered in Burmese and English."

DATABASE_PATH = Path(os.environ.get("RECAP_DB", ROOT_DIR / ".data" / "recap.sqlite3"))

# Session cookies are signed with this key. Set RECAP_SECRET in production.
SECRET = os.environ.get("RECAP_SECRET", "")
COOKIE_NAME = "recap_uid"
COOKIE_MAX_AGE = 60 * 60 * 24 * 30

# Cloudflare Turnstile (bot check in front of the access form).
TURNSTILE_SITE_KEY = os.environ.get("TURNSTILE_SITE_KEY", "")
TURNSTILE_SECRET = os.environ.get("TURNSTILE_SECRET", "")
TURNSTILE_URL = os.environ.get(
    "TURNSTILE_URL", "https://challenges.cloudflare.com/turnstile/v0/siteverify"
)

# Telegram bot used by the operator to accept or reject sign-ups.
TELEGRAM_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "")
TELEGRAM_WEBHOOK_SECRET = os.environ.get("TELEGRAM_WEBHOOK_SECRET", "")
TELEGRAM_API = "https://api.telegram.org"

# Speech engine (the myanmar-tts service).
ENGINE_URL = os.environ.get("RECAP_ENGINE_URL", "http://127.0.0.1:12000").rstrip("/")
ENGINE_TIMEOUT = float(os.environ.get("RECAP_ENGINE_TIMEOUT", "180"))

# Development helpers (outbox viewer + simulated Telegram decision).
ALLOW_DEV_TOOLS = os.environ.get("RECAP_DEV_TOOLS", "0") == "1"

MAX_TEXT_CHARS = int(os.environ.get("RECAP_MAX_CHARS", "1200"))
CREDITS_PER_100_CHARS = 1

PLANS = (
    {
        "id": "starter",
        "name": "Starter",
        "price_cents": 500,
        "credits": 500,
        "blurb": "Short recaps, single narrator.",
        "perks": ["500 credits", "1 voice", "WAV download"],
    },
    {
        "id": "pro",
        "name": "Pro",
        "price_cents": 1500,
        "credits": 2000,
        "blurb": "Weekly uploads with mixed narration.",
        "perks": ["2,000 credits", "all 4 Burmese voices", "batch notes", "priority queue"],
        "featured": True,
    },
    {
        "id": "studio",
        "name": "Studio",
        "price_cents": 4900,
        "credits": 8000,
        "blurb": "A team channel that ships daily.",
        "perks": ["8,000 credits", "voice cloning", "API access", "invoice export"],
    },
)

VOICES = (
    {"id": "shoon", "label": "Shoon", "engine": "nara"},
    {"id": "thazin", "label": "Thazin", "engine": "nara"},
    {"id": "ko-banyar", "label": "Ko Banyar", "engine": "nara"},
    {"id": "htet-myat", "label": "Htet Myat", "engine": "nara"},
)
