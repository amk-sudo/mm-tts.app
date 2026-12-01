import hashlib
import hmac
import logging
import math
import os
import time
import uuid

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse, Response as RawResponse
from pydantic import BaseModel, EmailStr, Field

from . import config, integrations
from .db import Store

log = logging.getLogger("recap.api")

router = APIRouter(prefix="/api")


def _key() -> bytes:
    # Ephemeral key keeps dev usable; production must set RECAP_SECRET.
    return (config.SECRET or "dev-secret-change-me").encode()


def sign(uid: str) -> str:
    mac = hmac.new(_key(), uid.encode(), hashlib.sha256).hexdigest()[:32]
    return f"{uid}.{mac}"


def unsign(value: str | None) -> str | None:
    if not value or "." not in value:
        return None
    uid, mac = value.rsplit(".", 1)
    expected = hmac.new(_key(), uid.encode(), hashlib.sha256).hexdigest()[:32]
    return uid if hmac.compare_digest(mac, expected) else None


def current_user(request: Request) -> dict | None:
    uid = unsign(request.cookies.get(config.COOKIE_NAME))
    if not uid:
        return None
    return request.app.state.store.user(uid)


def require_approved(request: Request) -> dict:
    user = current_user(request)
    if user is None:
        raise HTTPException(401, "no session")
    if user["status"] != "approved":
        raise HTTPException(403, f"access is {user['status']}")
    return user


class RateLimiter:
    def __init__(self, limit: int, window: float):
        self.limit = limit
        self.window = window
        self.hits: dict[str, list[float]] = {}

    def check(self, key: str) -> bool:
        now = time.time()
        stamps = [t for t in self.hits.get(key, []) if now - t < self.window]
        if len(stamps) >= self.limit:
            self.hits[key] = stamps
            return False
        stamps.append(now)
        self.hits[key] = stamps
        return True


access_limit = RateLimiter(5, 300)
speak_limit = RateLimiter(30, 60)


def client_ip(request: Request) -> str:
    # Cloudflare terminates TLS for us, so trust its header first.
    return (
        request.headers.get("cf-connecting-ip")
        or request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        or (request.client.host if request.client else "unknown")
    )


class AccessRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    email: EmailStr
    note: str = Field("", max_length=400)
    turnstile: str | None = None


class OrderRequest(BaseModel):
    plan_id: str


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=config.MAX_TEXT_CHARS)
    voice: str = "shoon"
    speed: float = Field(1.0, ge=0.7, le=1.4)


def plan(plan_id: str) -> dict:
    for item in config.PLANS:
        if item["id"] == plan_id:
            return item
    raise HTTPException(404, "unknown plan")


@router.get("/health")
def health(request: Request):
    return {
        "status": "ok",
        "engine": integrations.engine_health(),
        "telegram": integrations.telegram_configured(),
        "turnstile": bool(config.TURNSTILE_SECRET),
    }


@router.get("/plans")
def plans():
    return list(config.PLANS)


@router.get("/voices")
def voices():
    return list(config.VOICES)


@router.get("/session")
def session(request: Request):
    user = current_user(request)
    if user is None:
        return {"status": "anonymous"}
    return {
        "status": user["status"],
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "credits": user["credits"],
    }


@router.post("/access")
def create_access(payload: AccessRequest, request: Request):
    store: Store = request.app.state.store
    ip = client_ip(request)
    if not access_limit.check(ip):
        raise HTTPException(429, "too many requests, try later")

    ok, reason = integrations.verify_turnstile(payload.turnstile, ip)
    if not ok:
        raise HTTPException(400, f"turnstile failed: {reason}")

    user = store.request_access(payload.email, payload.name, payload.note)
    if user["status"] == "pending" and user.get("decided_at") is None:
        integrations.request_decision(store, user)

    response = JSONResponse(
        {
            "id": user["id"],
            "status": user["status"],
            "message": "Request sent. The operator approves it in Telegram.",
        }
    )
    response.set_cookie(
        config.COOKIE_NAME,
        sign(user["id"]),
        max_age=config.COOKIE_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=request.url.scheme == "https",
    )
    return response


@router.get("/access/status")
def access_status(request: Request):
    user = current_user(request)
    if user is None:
        raise HTTPException(404, "no request for this session")
    return {"status": user["status"], "credits": user["credits"], "id": user["id"]}


@router.post("/telegram/webhook")
async def telegram_webhook(request: Request):
    store: Store = request.app.state.store
    if config.TELEGRAM_WEBHOOK_SECRET:
        header = request.headers.get("x-telegram-bot-api-secret-token", "")
        if not hmac.compare_digest(header, config.TELEGRAM_WEBHOOK_SECRET):
            raise HTTPException(401, "bad secret token")

    update = await request.json()
    callback = update.get("callback_query")
    if not callback:
        return {"ok": True, "ignored": True}

    data = callback.get("data") or ""
    action, _, user_id = data.partition(":")
    if action not in {"acc", "rej"} or not user_id:
        integrations.answer_callback(callback.get("id", ""), "Unknown action")
        return {"ok": False, "reason": "unknown action"}

    approved = action == "acc"
    user = store.decide(user_id, approved, by=str(callback.get("from", {}).get("id", "")))
    if user is None:
        integrations.answer_callback(callback.get("id", ""), "User not found")
        return {"ok": False, "reason": "user not found"}

    label = "✅ Approved" if approved else "⛔ Rejected"
    integrations.answer_callback(callback.get("id", ""), label)
    message = callback.get("message") or {}
    integrations.edit_decision_message(
        message.get("chat", {}).get("id"),
        message.get("message_id"),
        f"{message.get('text', '')}\n\n{label}",
    )
    store.decide_outbox(user_id, "approved" if approved else "rejected", "telegram")
    return {"ok": True, "user": {"id": user["id"], "status": user["status"]}}


@router.get("/me")
def me(request: Request):
    user = require_approved(request)
    store: Store = request.app.state.store
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "status": user["status"],
        "credits": user["credits"],
        "orders": store.orders_for(user["id"]),
        "usage": store.usage_for(user["id"]),
    }


@router.post("/orders")
def create_order(payload: OrderRequest, request: Request):
    user = require_approved(request)
    store: Store = request.app.state.store
    return store.create_order(user["id"], plan(payload.plan_id))


@router.post("/orders/{order_id}/checkout")
def checkout(order_id: str, request: Request):
    user = require_approved(request)
    store: Store = request.app.state.store
    order = store.order(order_id)
    if order is None or order["user_id"] != user["id"]:
        raise HTTPException(404, "order not found")
    if order["status"] == "paid":
        return {"order": order, "already_paid": True}

    # Payment provider hook: swap this block for Stripe / KBZPay / WavePay.
    provider_ref = f"sim_{uuid.uuid4().hex[:10]}"
    paid = store.mark_paid(order_id, provider_ref)
    return {"order": paid, "credits": store.user(user["id"])["credits"]}


@router.post("/speak")
def speak(payload: SpeakRequest, request: Request):
    user = require_approved(request)
    store: Store = request.app.state.store
    if not speak_limit.check(user["id"]):
        raise HTTPException(429, "slow down")

    text = payload.text.strip()
    if payload.voice not in {v["id"] for v in config.VOICES}:
        raise HTTPException(400, "unknown voice")

    cost = max(1, math.ceil(len(text) / 100) * config.CREDITS_PER_100_CHARS)
    if user["credits"] < cost:
        raise HTTPException(402, "not enough credits")

    try:
        audio, duration = integrations.synthesize(text, payload.voice, payload.speed)
    except Exception as exc:
        log.warning("engine error: %s", exc)
        raise HTTPException(503, "speech engine unavailable") from None

    store.record_usage(user["id"], len(text), cost, payload.voice, duration)
    return RawResponse(
        audio,
        media_type="audio/wav",
        headers={
            "X-Duration": f"{duration:.2f}",
            "X-Credits-Spent": str(cost),
            "X-Credits-Left": str(store.user(user["id"])["credits"]),
            "Content-Disposition": 'inline; filename="recap.wav"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/dev/outbox")
def dev_outbox(request: Request):
    if not config.ALLOW_DEV_TOOLS:
        raise HTTPException(404, "not found")
    return request.app.state.store.outbox()


@router.post("/dev/decide/{item_id}")
def dev_decide(item_id: str, decision: str, request: Request):
    if not config.ALLOW_DEV_TOOLS:
        raise HTTPException(404, "not found")
    store: Store = request.app.state.store
    item = store.outbox_item(item_id)
    if item is None:
        raise HTTPException(404, "item not found")
    approved = decision == "approve"
    user = store.decide(item["user_id"], approved, "dev-tools")
    store.decide_outbox(item_id, "approved" if approved else "rejected", "dev-tools")
    return {"item": store.outbox_item(item_id), "user": {"id": user["id"], "status": user["status"]}}
