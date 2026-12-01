import numpy as np

from ..types import EngineInfo, SynthOptions, Voice
from .base import BaseEngine

_VOICES = {
    "shoon": "Shoon",
    "thazin": "Thazin",
    "ko-banyar": "Ko Banyar",
    "htet-myat": "Htet Myat",
}


class NaraEngine(BaseEngine):
    info = EngineInfo(
        id="nara",
        label="Nara Mini v1",
        license="Apache-2.0",
        commercial_use=True,
        supports_cloning=False,
        supports_speed=False,
        voices=tuple(Voice(k, v) for k, v in _VOICES.items()),
        note="Kokoro-based ONNX voices. Roughly 0.5 s of compute per 3 s of audio on CPU.",
    )

    def load(self) -> None:
        from nara.engine import NaraEngine as OnnxEngine

        self._engine = OnnxEngine()

    def synthesize(self, text: str, opts: SynthOptions) -> np.ndarray:
        return self._engine.synthesize(text, opts.voice, opts.normalize_numbers)
