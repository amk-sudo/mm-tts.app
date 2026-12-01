import hashlib
import json
from pathlib import Path

from .types import SynthOptions


def _file_digest(path: str | None) -> str | None:
    if not path:
        return None
    digest = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


class AudioCache:
    def __init__(self, root: Path | str, enabled: bool = True):
        self.root = Path(root)
        self.enabled = enabled
        if self.enabled:
            self.root.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def key(engine_id: str, text: str, opts: SynthOptions) -> str:
        payload = json.dumps(
            {
                "engine": engine_id,
                "text": text,
                "voice": opts.voice,
                "speed": opts.speed,
                "steps": opts.steps,
                "normalize_numbers": opts.normalize_numbers,
                "ref_audio": _file_digest(opts.ref_audio),
                "ref_text": opts.ref_text,
            },
            ensure_ascii=False,
            sort_keys=True,
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    def get(self, key: str) -> bytes | None:
        if not self.enabled:
            return None
        path = self.root / f"{key}.wav"
        return path.read_bytes() if path.exists() else None

    def put(self, key: str, data: bytes) -> None:
        if not self.enabled:
            return
        tmp = self.root / f".{key}.tmp"
        tmp.write_bytes(data)
        tmp.replace(self.root / f"{key}.wav")

    def stats(self) -> dict:
        if not self.enabled:
            return {"enabled": False, "entries": 0, "bytes": 0}
        files = list(self.root.glob("*.wav"))
        return {
            "enabled": True,
            "entries": len(files),
            "bytes": sum(f.stat().st_size for f in files),
        }
