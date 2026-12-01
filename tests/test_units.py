import numpy as np

from myanmar_tts.audio import duration_seconds, to_wav_bytes
from myanmar_tts.cache import AudioCache
from myanmar_tts.types import SynthOptions


def test_wav_roundtrip():
    samples = np.zeros(24000, dtype=np.float32)
    data = to_wav_bytes(samples)
    assert len(data) == 44 + 24000 * 2
    assert duration_seconds(samples) == 1.0


def test_cache_key_tracks_options(tmp_path):
    ref = tmp_path / "ref.wav"
    ref.write_bytes(b"reference")

    base = AudioCache.key("nara", "hello", SynthOptions(voice="shoon"))
    assert base == AudioCache.key("nara", "hello", SynthOptions(voice="shoon"))
    assert base != AudioCache.key("nara", "hello", SynthOptions(voice="thazin"))
    assert base != AudioCache.key("f5", "hello", SynthOptions(voice="shoon"))
    assert base != AudioCache.key("nara", "hello", SynthOptions(voice="shoon", speed=1.2))
    assert base != AudioCache.key(
        "f5", "hello", SynthOptions(voice="shoon", ref_audio=str(ref), ref_text="x")
    )


def test_cache_roundtrip(tmp_path):
    cache = AudioCache(tmp_path / "cache")
    assert cache.get("missing") is None

    cache.put("abc", b"audio-bytes")
    assert cache.get("abc") == b"audio-bytes"
    assert cache.stats() == {"enabled": True, "entries": 1, "bytes": 11}

    disabled = AudioCache(tmp_path / "off", enabled=False)
    disabled.put("abc", b"audio-bytes")
    assert disabled.get("abc") is None
