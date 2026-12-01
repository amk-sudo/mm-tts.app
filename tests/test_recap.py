import io
import wave

import pytest
from fastapi.testclient import TestClient

from recap import api as recap_api
from recap import build as bundle
from recap import config, integrations
from recap.main import create_app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATABASE_PATH", tmp_path / "recap.sqlite3")
    monkeypatch.setattr(config, "ALLOW_DEV_TOOLS", True)
    monkeypatch.setattr(config, "SECRET", "test-secret")
    monkeypatch.setattr(config, "TURNSTILE_SECRET", "")
    monkeypatch.setattr(config, "TURNSTILE_SITE_KEY", "")
    monkeypatch.setattr(config, "TELEGRAM_TOKEN", "")
    monkeypatch.setattr(config, "TELEGRAM_WEBHOOK_SECRET", "")
    recap_api.access_limit.hits.clear()
    recap_api.speak_limit.hits.clear()
    with TestClient(create_app()) as test_client:
        yield test_client


def request_access(client, email="editor@recapstudio.app"):
    return client.post(
        "/api/access",
        json={"name": "Editor", "email": email, "note": "weekly recaps"},
    )


def approve(client, decision="approve"):
    items = client.get("/api/dev/outbox").json()
    assert items, "no telegram card queued"
    return client.post(f"/api/dev/decide/{items[0]['id']}?decision={decision}")


def fake_synth(text, voice, speed=1.0):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(24000)
        handle.writeframes(b"\x00\x00" * 2400)
    return buffer.getvalue(), 0.1


def test_pages_render_with_mobile_nav(client):
    for path in ("/", "/start", "/studio", "/dashboard", "/docs", "/about"):
        response = client.get(path)
        assert response.status_code == 200, path
        assert "mobilebar" in response.text, path
    assert 'id="speakerBtn"' in client.get("/studio").text
    assert "Payment dashboard" in client.get("/dashboard").text


def test_security_headers(client):
    response = client.get("/")
    assert "script-src 'self'" in response.headers["content-security-policy"]
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"


def test_access_request_is_pending_until_operator_approves(client):
    created = request_access(client)
    assert created.status_code == 200
    assert created.json()["status"] == "pending"

    outbox = client.get("/api/dev/outbox").json()
    assert outbox[0]["kind"] == "access_request"
    assert "editor@recapstudio.app" in outbox[0]["payload"]

    assert client.get("/api/me").status_code == 403
    assert approve(client).json()["user"]["status"] == "approved"
    assert client.get("/api/me").json()["credits"] == 0


def test_rejected_user_is_blocked(client):
    request_access(client, "nope@recapstudio.app")
    approve(client, decision="reject")
    assert client.get("/api/access/status").json()["status"] == "rejected"
    assert client.get("/api/me").status_code == 403


def test_checkout_adds_credits_and_invoice(client):
    request_access(client)
    approve(client)
    order = client.post("/api/orders", json={"plan_id": "pro"}).json()
    assert order["status"] == "pending"

    paid = client.post(f"/api/orders/{order['id']}/checkout").json()
    assert paid["order"]["status"] == "paid"
    assert paid["credits"] == 2000

    me = client.get("/api/me").json()
    assert me["credits"] == 2000
    assert me["orders"][0]["plan_id"] == "pro"


def test_speak_deducts_credits(client, monkeypatch):
    monkeypatch.setattr(integrations, "synthesize", fake_synth)
    request_access(client)
    approve(client)
    order = client.post("/api/orders", json={"plan_id": "starter"}).json()
    client.post(f"/api/orders/{order['id']}/checkout")

    audio = client.post(
        "/api/speak",
        json={"text": "x" * 250, "voice": "thazin", "speed": 1.0},
    )
    assert audio.status_code == 200
    assert audio.headers["content-type"] == "audio/wav"
    assert audio.headers["x-credits-spent"] == "3"
    assert client.get("/api/me").json()["credits"] == 497


def test_speak_requires_credits(client, monkeypatch):
    monkeypatch.setattr(integrations, "synthesize", fake_synth)
    request_access(client)
    approve(client)
    response = client.post("/api/speak", json={"text": "hello", "voice": "shoon"})
    assert response.status_code == 402


def test_speak_rejects_unknown_voice(client, monkeypatch):
    monkeypatch.setattr(integrations, "synthesize", fake_synth)
    request_access(client)
    approve(client)
    order = client.post("/api/orders", json={"plan_id": "starter"}).json()
    client.post(f"/api/orders/{order['id']}/checkout")
    response = client.post("/api/speak", json={"text": "hi", "voice": "nope"})
    assert response.status_code == 400


def test_turnstile_failure_blocks_request(client, monkeypatch):
    monkeypatch.setattr(config, "TURNSTILE_SECRET", "secret")
    response = request_access(client)
    assert response.status_code == 400
    assert "turnstile" in response.json()["detail"]


def test_telegram_webhook_requires_secret_and_decides(client, monkeypatch):
    request_access(client)
    user_id = client.get("/api/access/status").json()["id"]

    monkeypatch.setattr(config, "TELEGRAM_WEBHOOK_SECRET", "hook-secret")
    payload = {
        "callback_query": {
            "id": "cb1",
            "from": {"id": 42},
            "data": f"acc:{user_id}",
            "message": {"message_id": 7, "chat": {"id": 99}, "text": "card"},
        }
    }
    assert client.post("/api/telegram/webhook", json=payload).status_code == 401
    ok = client.post(
        "/api/telegram/webhook",
        json=payload,
        headers={"X-Telegram-Bot-Api-Secret-Token": "hook-secret"},
    )
    assert ok.status_code == 200
    assert ok.json()["user"]["status"] == "approved"


def test_rate_limit_on_access_requests(client, monkeypatch):
    monkeypatch.setattr("recap.api.access_limit", type("L", (), {"check": lambda self, key: False})())
    assert request_access(client).status_code == 429


def test_bundle_obfuscation_hides_strings(tmp_path, monkeypatch):
    monkeypatch.setattr(bundle, "DIST", tmp_path)
    info = bundle.build()
    js = (tmp_path / "app.min.js").read_text()
    assert "__R(" in js
    assert "Content-Type" not in js
    assert "accessForm" not in js
    assert info["js_bytes"] > 5000
