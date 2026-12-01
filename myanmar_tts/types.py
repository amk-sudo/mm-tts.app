from dataclasses import dataclass


@dataclass(frozen=True)
class Voice:
    id: str
    label: str


@dataclass(frozen=True)
class EngineInfo:
    id: str
    label: str
    license: str
    commercial_use: bool
    supports_cloning: bool
    supports_speed: bool
    voices: tuple[Voice, ...]
    note: str = ""


@dataclass
class SynthOptions:
    voice: str
    speed: float = 1.0
    steps: int = 50
    normalize_numbers: bool = True
    ref_audio: str | None = None
    ref_text: str | None = None
