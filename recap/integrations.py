import logging

import httpx

from . import config

log = logging.getLogger("recap.integrations")


def verify_turnstile(token: str | None, ip: str | None) -> tuple[bool, str]:
    """Server-side check of the Cloudflare Turnstile token."""
    if not config.TURNSTILE_SECRET:
        return True, "dev-mode"
    if not token:
        return False, "missing-token"
    try:
        response = httpx.post(
            config.TURNSTILE_URL,
            data={
                "secret": config.TURNSTILE_SECRET,
                "response": token,
                "remoteip": ip or "",
            },
            timeout=10,
        )
        body = response.json()
        return bool(body.get("success")), ",".join(body.get("error-codes") or []) or "ok"
    except Exception as exc:  # network failure must fail closed
        log.warning("turnstile verify failed: %s", exc)
        return False, "verify-error"


def telegram_configured() -> bool:
    return bool(config.TELEGRAM_TOKEN and config.TELEGRAM_CHAT_ID)


def _telegram(method: str, payload: dict) -> dict | None:
    if not telegram_configured():
        return None
    try:
        response = httpx.post(
            f"{config.TELEGRAM_API}/bot{config.TELEGRAM_TOKEN}/{method}",
            json=payload,
            timeout=10,
        )
        return response.json()
    except Exception as exc:
        log.warning("telegram %s failed: %s", method, exc)
        return None


def request_decision(store, user: dict) -> dict:
    """Send the accept/reject card to the operator chat (or the dev outbox)."""
    text = (
        "🎬 New Myanmar TTS App access request\n\n"
        f"Name: {user['name'] or '—'}\n"
        f"Email: {user['email']}\n"
        f"Note: {user['note'] or '—'}\n"
        f"User ID: {user['id']}"
    )
    item = store.enqueue("access_request", user["id"], text)
    _telegram(
        "sendMessage",
        {
            "chat_id": config.TELEGRAM_CHAT_ID,
            "text": text,
            "reply_markup": {
                "inline_keyboard": [
                    [
                        {"text": "✅ Accept", "callback_data": f"acc:{user['id']}"},
                        {"text": "⛔ Reject", "callback_data": f"rej:{user['id']}"},
                    ]
                ]
            },
        },
    )
    return item


def answer_callback(callback_id: str, text: str) -> None:
    _telegram("answerCallbackQuery", {"callback_query_id": callback_id, "text": text})


def edit_decision_message(chat_id, message_id, text: str) -> None:
    _telegram(
        "editMessageText",
        {"chat_id": chat_id, "message_id": message_id, "text": text, "reply_markup": {"inline_keyboard": []}},
    )


def synthesize(text: str, voice: str, speed: float = 1.0) -> tuple[bytes, float]:
    response = httpx.post(
        f"{config.ENGINE_URL}/v1/synthesize",
        json={
            "text": text,
            "engine": "nara",
            "voice": voice,
            "speed": speed,
            "normalize_numbers": True,
        },
        timeout=config.ENGINE_TIMEOUT,
    )
    response.raise_for_status()
    duration = float(response.headers.get("x-duration") or 0)
    return response.content, duration


def engine_health() -> dict:
    try:
        response = httpx.get(f"{config.ENGINE_URL}/v1/health", timeout=5)
        return {"ok": response.status_code == 200, "detail": response.json()}
    except Exception as exc:
        return {"ok": False, "detail": str(exc)}
