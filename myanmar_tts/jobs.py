import queue
import threading
import time
import uuid
from dataclasses import dataclass, field


@dataclass
class Job:
    id: str
    engine: str
    voice: str
    text: str
    status: str = "queued"
    error: str | None = None
    audio: bytes | None = None
    cached: bool = False
    duration: float | None = None
    created_at: float = field(default_factory=time.time)
    started_at: float | None = None
    finished_at: float | None = None

    def public(self) -> dict:
        elapsed = None
        if self.started_at:
            elapsed = round((self.finished_at or time.time()) - self.started_at, 2)
        return {
            "id": self.id,
            "status": self.status,
            "engine": self.engine,
            "voice": self.voice,
            "cached": self.cached,
            "duration": self.duration,
            "elapsed": elapsed,
            "error": self.error,
        }


class JobManager:
    def __init__(self, workers: int = 1, ttl: float = 3600.0):
        self._jobs: dict[str, Job] = {}
        self._lock = threading.Lock()
        self._queue: queue.Queue = queue.Queue()
        self._ttl = ttl
        for _ in range(max(1, workers)):
            threading.Thread(target=self._work, daemon=True).start()

    def submit(self, fn, *, engine: str, voice: str, text: str) -> Job:
        job = Job(id=uuid.uuid4().hex[:12], engine=engine, voice=voice, text=text)
        with self._lock:
            self._prune()
            self._jobs[job.id] = job
        self._queue.put((job, fn))
        return job

    def get(self, job_id: str) -> Job | None:
        with self._lock:
            return self._jobs.get(job_id)

    def stats(self) -> dict:
        with self._lock:
            return {
                "jobs": len(self._jobs),
                "queued": sum(1 for j in self._jobs.values() if j.status == "queued"),
                "running": sum(1 for j in self._jobs.values() if j.status == "running"),
            }

    def _prune(self) -> None:
        cutoff = time.time() - self._ttl
        stale = [
            jid
            for jid, job in self._jobs.items()
            if job.finished_at and job.finished_at < cutoff
        ]
        for jid in stale:
            del self._jobs[jid]

    def _work(self) -> None:
        while True:
            job, fn = self._queue.get()
            job.status = "running"
            job.started_at = time.time()
            try:
                job.audio, job.cached, job.duration = fn()
                job.status = "done"
            except Exception as exc:
                job.status = "error"
                job.error = str(exc)
            finally:
                job.finished_at = time.time()
                self._queue.task_done()
