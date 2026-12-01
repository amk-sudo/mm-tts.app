import numpy as np

from ..types import EngineInfo, SynthOptions, Voice
from .base import BaseEngine


def _route_wav_io_through_soundfile() -> None:
    """torchaudio 2.9+ decodes via torchcodec, which needs system ffmpeg libs.

    The F5 package only reads and writes WAV, so route I/O through soundfile
    to keep the container free of ffmpeg.
    """
    import soundfile as sf
    import torch
    import torchaudio

    if getattr(torchaudio, "_myanmar_tts_soundfile", False):
        return

    def load(path, *args, **kwargs):
        data, sr = sf.read(str(path), dtype="float32", always_2d=True)
        return torch.from_numpy(data.T.copy()), sr

    def save(path, wav, sr, **kwargs):
        sf.write(str(path), wav.squeeze(0).cpu().numpy(), sr)

    torchaudio.load = load
    torchaudio.save = save
    torchaudio._myanmar_tts_soundfile = True


class F5Engine(BaseEngine):
    info = EngineInfo(
        id="f5",
        label="F5-TTS Burmese v2",
        license="CC BY-NC 4.0",
        commercial_use=False,
        supports_cloning=True,
        supports_speed=True,
        voices=(Voice("default", "Default voice"),),
        note="Clones a voice from 3-5 s of reference audio. Non-commercial use only. Slow on CPU.",
    )

    def load(self) -> None:
        _route_wav_io_through_soundfile()
        from f5_myanmar_tts import MyanmarTTS

        self._tts = MyanmarTTS()

    def synthesize(self, text: str, opts: SynthOptions) -> np.ndarray:
        wav = self._tts.speak(
            text,
            output_file=None,
            ref_audio=opts.ref_audio,
            ref_text=opts.ref_text,
            speed=opts.speed,
            steps=opts.steps,
        )
        return np.asarray(wav.detach().cpu().numpy(), dtype=np.float32).reshape(-1)
