import threading
from abc import ABC, abstractmethod

import numpy as np

from ..types import EngineInfo, SynthOptions


class BaseEngine(ABC):
    info: EngineInfo

    def __init__(self):
        self._loaded = False
        self._load_lock = threading.Lock()

    @abstractmethod
    def load(self) -> None:
        """Load model weights. Called once, on first use."""

    @abstractmethod
    def synthesize(self, text: str, opts: SynthOptions) -> np.ndarray:
        """Return mono float32 samples at 24 kHz."""

    def ensure_loaded(self) -> None:
        if self._loaded:
            return
        with self._load_lock:
            if not self._loaded:
                self.load()
                self._loaded = True

    @property
    def loaded(self) -> bool:
        return self._loaded

    def validate(self, opts: SynthOptions) -> None:
        known = {v.id for v in self.info.voices}
        if opts.voice not in known:
            raise ValueError(f"{self.info.id}: voice must be one of {sorted(known)}")
