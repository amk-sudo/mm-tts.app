import os
import tempfile
import threading
from contextlib import asynccontextmanager
from dataclasses import asdict
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, Response
from pydantic import BaseModel, Field

from .. import __version__
from ..audio import SAMPLE_RATE, to_wav_bytes
from ..cache import AudioCache
from ..engines import UnknownEngine, engine_infos, get_engine, loaded_engines
from ..jobs import JobManager
from ..types import SynthOptions
from .design import DESIGN_PAGE
from .ui import PAGE

MAX_CHARS = int(os.environ.get("MYANMAR_TTS_MAX_CHARS", "2000"))
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
DEFAULT_CACHE_DIR = Path(os.environ.get("MYANMAR_TTS_CACHE", ".cache/tts"))
DIST_DIR = Path(__file__).resolve().parents[2] / "dist"
APK_NAME = "myanmar-tts-1.0.apk"


def wav_duration(data: bytes) -> float:
    return round(max(0, len(data) - 44) / (SAMPLE_RATE * 2), 2)


class SynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_CHARS)
    engine: str = "nara"
    voice: str | None = None
    speed: float = Field(1.0, ge=0.5, le=2.0)
    steps: int = Field(50, ge=4, le=64)
    normalize_numbers: bool = True


class Service:
    def __init__(self, cache_dir=None, cache_enabled: bool = True, workers: int = 1):
        self.cache = AudioCache(cache_dir or DEFAULT_CACHE_DIR, cache_enabled)
        self.jobs = JobManager(workers=workers)
        self._gate = threading.Semaphore(int(os.environ.get("MYANMAR_TTS_CONCURRENCY", "2")))

    def run(self, engine_id: str, text: str, opts: SynthOptions) -> tuple[bytes, bool, float]:
        engine = get_engine(engine_id)
        engine.validate(opts)

        key = self.cache.key(engine_id, text, opts)
        cached = self.cache.get(key)
        if cached is not None:
            return cached, True, wav_duration(cached)

        with self._gate:
            engine.ensure_loaded()
            samples = engine.synthesize(text, opts)

        data = to_wav_bytes(samples)
        self.cache.put(key, data)
        return data, False, round(samples.size / SAMPLE_RATE, 2)


def _audio_response(data: bytes, cached: bool, duration: float) -> Response:
    return Response(
        data,
        media_type="audio/wav",
        headers={
            "Content-Disposition": 'inline; filename="speech.wav"',
            "X-Duration": f"{duration:.2f}",
            "X-Cache": "hit" if cached else "miss",
        },
    )


def create_app(
    *,
    cache_dir: Path | str | None = None,
    cache_enabled: bool = True,
    workers: int = 1,
    preload: str | None = None,
) -> FastAPI:
    service = Service(cache_dir=cache_dir, cache_enabled=cache_enabled, workers=workers)

    @asynccontextmanager
    async def lifespan(_app):
        for name in (preload or "").split(","):
            if name.strip():
                get_engine(name.strip()).ensure_loaded()
        yield

    app = FastAPI(title="Myanmar TTS Engine", version=__version__, lifespan=lifespan)

    def require_key(x_api_key: str | None = Header(default=None, alias="X-API-Key")):
        expected = os.environ.get("MYANMAR_TTS_API_KEY")
        if expected and x_api_key != expected:
            raise HTTPException(status_code=401, detail="invalid API key")

    guard = [Depends(require_key)]

    def engine_or_404(engine_id: str):
        try:
            return get_engine(engine_id)
        except UnknownEngine:
            raise HTTPException(404, f"unknown engine: {engine_id}") from None

    def options(req: SynthesizeRequest) -> SynthOptions:
        engine = engine_or_404(req.engine)
        opts = SynthOptions(
            voice=req.voice or engine.info.voices[0].id,
            speed=req.speed,
            steps=req.steps,
            normalize_numbers=req.normalize_numbers,
        )
        try:
            engine.validate(opts)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from None
        return opts

    @app.get("/v1/engines")
    def engines():
        return [asdict(info) for info in engine_infos()]

    @app.get("/v1/health")
    def health():
        return {
            "status": "ok",
            "version": __version__,
            "loaded": loaded_engines(),
            "cache": service.cache.stats(),
            "jobs": service.jobs.stats(),
        }

    @app.post("/v1/synthesize", dependencies=guard)
    def synthesize(req: SynthesizeRequest):
        opts = options(req)
        try:
            data, cached, duration = service.run(req.engine, req.text.strip(), opts)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from None
        return _audio_response(data, cached, duration)

    @app.post("/v1/synthesize/clone", dependencies=guard)
    def synthesize_clone(
        text: str = Form(..., min_length=1, max_length=MAX_CHARS),
        engine: str = Form("f5"),
        voice: str | None = Form(None),
        speed: float = Form(1.0),
        steps: int = Form(50),
        normalize_numbers: bool = Form(True),
        ref_text: str | None = Form(None),
        ref_audio: UploadFile = File(...),
    ):
        target = engine_or_404(engine)
        if not target.info.supports_cloning:
            raise HTTPException(400, f"{engine} does not support voice cloning")
        if not ref_text or not ref_text.strip():
            raise HTTPException(400, "ref_text is required with reference audio")

        payload = ref_audio.file.read(MAX_UPLOAD_BYTES + 1)
        if len(payload) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "reference audio must be under 10 MB")

        suffix = Path(ref_audio.filename or "ref.wav").suffix or ".wav"
        fd, ref_path = tempfile.mkstemp(suffix=suffix)
        with os.fdopen(fd, "wb") as fh:
            fh.write(payload)
        try:
            opts = SynthOptions(
                voice=voice or target.info.voices[0].id,
                speed=speed,
                steps=steps,
                normalize_numbers=normalize_numbers,
                ref_audio=ref_path,
                ref_text=ref_text.strip(),
            )
            try:
                target.validate(opts)
                data, cached, duration = service.run(engine, text.strip(), opts)
            except ValueError as exc:
                raise HTTPException(400, str(exc)) from None
        finally:
            os.unlink(ref_path)
        return _audio_response(data, cached, duration)

    @app.post("/v1/jobs", dependencies=guard)
    def create_job(req: SynthesizeRequest):
        opts = options(req)
        job = service.jobs.submit(
            lambda: service.run(req.engine, req.text.strip(), opts),
            engine=req.engine,
            voice=opts.voice,
            text=req.text,
        )
        return job.public()

    @app.get("/v1/jobs/{job_id}", dependencies=guard)
    def job_status(job_id: str):
        job = service.jobs.get(job_id)
        if job is None:
            raise HTTPException(404, "job not found")
        return job.public()

    @app.get("/v1/jobs/{job_id}/audio", dependencies=guard)
    def job_audio(job_id: str):
        job = service.jobs.get(job_id)
        if job is None:
            raise HTTPException(404, "job not found")
        if job.status != "done" or job.audio is None:
            raise HTTPException(409, f"job is {job.status}")
        return _audio_response(job.audio, job.cached, job.duration or wav_duration(job.audio))

    @app.get("/", response_class=HTMLResponse)
    def index():
        return PAGE

    @app.get("/design", response_class=HTMLResponse)
    def design():
        return DESIGN_PAGE

    @app.get(f"/download/{APK_NAME}")
    def download_apk():
        apk = DIST_DIR / APK_NAME
        if not apk.exists():
            raise HTTPException(404, "APK not built")
        return FileResponse(apk, media_type="application/vnd.android.package-archive",
                            filename=APK_NAME)

    return app


app = create_app(preload=os.environ.get("MYANMAR_TTS_PRELOAD"))
