import json
import os
import re
import sys
import threading
import wave
from pathlib import Path

import numpy as np
import onnxruntime as ort

MODEL_DIR = Path(os.environ.get("NARA_MODEL_DIR") or Path(__file__).resolve().parent / "model")
sys.path.insert(0, str(MODEL_DIR))

from frontend.english import to_tokens  # noqa: E402
from frontend.my_numbers import verbalize  # noqa: E402
from frontend.nara_frontend import phonemize, prepare_names  # noqa: E402

SAMPLE_RATE = 24000
VOICES = {
    "shoon": "Shoon",
    "thazin": "Thazin",
    "ko-banyar": "Ko Banyar",
    "htet-myat": "Htet Myat",
}


def split_speech(text, limit=200):
    units = []
    for sentence in re.split(r"(?<=[။!?…\n])\s*", text):
        for clause in re.split(r"(?<=၊)\s*", sentence):
            while len(clause) > limit:
                cut = clause.rfind(" ", 0, limit)
                if cut <= 0:
                    cut = limit
                units.append(clause[:cut])
                clause = clause[cut:].strip()
            if clause.strip():
                units.append(clause.strip())
    pieces, current = [], ""
    for unit in units:
        if current and len(current) + 1 + len(unit) > limit:
            pieces.append(current)
            current = unit
        else:
            current = f"{current} {unit}".strip()
    if current:
        pieces.append(current)
    return pieces


class _Voice:
    def __init__(self, folder: Path, threads: int):
        self.meta = json.loads((folder / "voice.json").read_text(encoding="utf-8"))
        options = ort.SessionOptions()
        options.intra_op_num_threads = threads
        options.inter_op_num_threads = 1
        self.encoder = ort.InferenceSession(
            str(folder / "encoder.onnx"), options, providers=["CPUExecutionProvider"]
        )
        self.decoder = ort.InferenceSession(
            str(folder / "decoder.onnx"), options, providers=["CPUExecutionProvider"]
        )


class NaraEngine:
    def __init__(self, model_dir: Path = MODEL_DIR, threads: int = 4):
        self.model_dir = Path(model_dir)
        self.threads = threads
        self._voices: dict[str, _Voice] = {}
        self._lock = threading.Lock()

    def _voice(self, voice: str) -> _Voice:
        if voice not in VOICES:
            raise ValueError(f"Unknown voice: {voice}")
        with self._lock:
            if voice not in self._voices:
                self._voices[voice] = _Voice(self.model_dir / "onnx" / voice, self.threads)
            return self._voices[voice]

    @property
    def loaded_voices(self):
        return sorted(self._voices)

    def warm(self, voices=("shoon",)):
        for voice in voices:
            self._voice(voice)

    def synthesize(self, text: str, voice: str = "shoon", normalize_numbers: bool = True) -> np.ndarray:
        if not text.strip():
            raise ValueError("Text must contain speech")
        model = self._voice(voice)
        vocab = model.meta["vocab"]
        centers = np.asarray(model.meta["centers"])

        if normalize_numbers:
            text = verbalize(text)

        audio = []
        for piece in split_speech(text):
            chars = phonemize(to_tokens(prepare_names(piece)))
            tokens = [vocab[c] for c in chars if c in vocab]
            if not tokens:
                raise ValueError("A passage produced no phonemes")
            if len(tokens) > 508:
                raise ValueError("A passage exceeds the phoneme context limit")

            index = int(np.argmin(np.abs(centers - len(tokens))))
            style = np.asarray([model.meta["styles"][index]], dtype=np.float32)
            durations, prosody, encoded_text = model.encoder.run(
                ["durations", "prosody", "text"],
                {"tokens": np.asarray([[0, *tokens, 0]], dtype=np.int64), "style": style},
            )
            if durations.min() < 1 or not 1 <= durations.sum() <= 20000:
                raise ValueError("Invalid predicted duration")

            samples = model.decoder.run(
                None,
                {
                    "prosody": np.repeat(prosody, durations[0], axis=2),
                    "text": np.repeat(encoded_text, durations[0], axis=2),
                    "style": style,
                },
            )[0].reshape(-1)
            if samples.size < 2400 or not np.isfinite(samples).all():
                raise ValueError("The model produced invalid audio")
            if audio:
                audio.append(np.zeros(4800, dtype=np.float32))
            audio.append(samples)

        return np.clip(np.concatenate(audio), -1, 1)


def wav_bytes(samples: np.ndarray) -> bytes:
    import io

    buf = io.BytesIO()
    with wave.open(buf, "wb") as out:
        out.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        out.writeframes((samples * 32767).astype("<i2").tobytes())
    return buf.getvalue()
