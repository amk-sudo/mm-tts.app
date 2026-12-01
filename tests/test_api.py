import time

import pytest
from fastapi.testclient import TestClient

from myanmar_tts.service.app import create_app


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    app = create_app(cache_dir=tmp_path_factory.mktemp("cache"), workers=1)
    with TestClient(app) as test_client:
        yield test_client


def test_engine_metadata(client):
    engines = {e["id"]: e for e in client.get("/v1/engines").json()}
    assert set(engines) == {"nara", "f5"}
    assert len(engines["nara"]["voices"]) == 4
    assert engines["nara"]["commercial_use"] is True
    assert engines["nara"]["supports_cloning"] is False
    assert engines["f5"]["supports_cloning"] is True
    assert engines["f5"]["commercial_use"] is False


def test_health(client):
    body = client.get("/v1/health").json()
    assert body["status"] == "ok"
    assert body["cache"]["enabled"] is True
    assert isinstance(body["loaded"], list)


def test_synthesize_nara_and_cache(client):
    payload = {"text": "မင်္ဂလာပါ", "engine": "nara", "voice": "shoon"}

    first = client.post("/v1/synthesize", json=payload)
    assert first.status_code == 200
    assert first.headers["content-type"] == "audio/wav"
    assert first.headers["x-cache"] == "miss"
    assert len(first.content) > 40000
    assert float(first.headers["x-duration"]) > 0.3

    second = client.post("/v1/synthesize", json=payload)
    assert second.status_code == 200
    assert second.headers["x-cache"] == "hit"
    assert second.content == first.content


def test_job_flow(client):
    created = client.post(
        "/v1/jobs", json={"text": "မင်္ဂလာပါ ခင်ဗျာ", "engine": "nara", "voice": "thazin"}
    )
    assert created.status_code == 200
    job = created.json()
    assert job["status"] in {"queued", "running"}

    deadline = time.time() + 120
    while time.time() < deadline:
        job = client.get(f"/v1/jobs/{job['id']}").json()
        if job["status"] in {"done", "error"}:
            break
        time.sleep(0.2)
    assert job["status"] == "done", job
    assert job["duration"] > 0

    audio = client.get(f"/v1/jobs/{job['id']}/audio")
    assert audio.status_code == 200
    assert len(audio.content) > 40000


def test_validation_errors(client):
    assert client.post("/v1/synthesize", json={"text": "", "engine": "nara"}).status_code == 422
    assert client.post("/v1/synthesize", json={"text": "hi", "engine": "nope"}).status_code == 404
    assert (
        client.post("/v1/synthesize", json={"text": "hi", "engine": "nara", "voice": "bad"}).status_code
        == 400
    )
    assert (
        client.post("/v1/synthesize", json={"text": "hi", "engine": "f5", "voice": "shoon"}).status_code
        == 400
    )


def test_clone_rejects_non_cloning_engine(client):
    response = client.post(
        "/v1/synthesize/clone",
        data={"text": "မင်္ဂလာပါ", "engine": "nara"},
        files={"ref_audio": ("ref.wav", b"RIFF-not-really", "audio/wav")},
    )
    assert response.status_code == 400
    assert "does not support" in response.json()["detail"]


def test_unknown_job(client):
    assert client.get("/v1/jobs/deadbeef").status_code == 404
    assert client.get("/v1/jobs/deadbeef/audio").status_code == 404
