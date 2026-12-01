import threading

from ..types import EngineInfo
from .base import BaseEngine
from .f5 import F5Engine
from .nara import NaraEngine

_CLASSES: dict[str, type[BaseEngine]] = {cls.info.id: cls for cls in (NaraEngine, F5Engine)}
_instances: dict[str, BaseEngine] = {}
_lock = threading.Lock()


class UnknownEngine(KeyError):
    pass


def engine_infos() -> list[EngineInfo]:
    return [cls.info for cls in _CLASSES.values()]


def get_engine(engine_id: str) -> BaseEngine:
    cls = _CLASSES.get(engine_id)
    if cls is None:
        raise UnknownEngine(engine_id)
    with _lock:
        engine = _instances.get(engine_id)
        if engine is None:
            engine = cls()
            _instances[engine_id] = engine
        return engine


def loaded_engines() -> list[str]:
    with _lock:
        return sorted(name for name, engine in _instances.items() if engine.loaded)
