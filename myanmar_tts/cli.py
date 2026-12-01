import argparse
import os
import sys
from pathlib import Path

from .audio import duration_seconds, to_wav_bytes
from .engines import engine_infos, get_engine
from .types import SynthOptions


def _cmd_voices(_args) -> int:
    for info in engine_infos():
        licence = "commercial OK" if info.commercial_use else "non-commercial"
        print(f"{info.id:<8} {info.label} [{info.license} · {licence}]")
        print(f"         voices: {', '.join(v.id for v in info.voices)}")
        if info.note:
            print(f"         {info.note}")
    return 0


def _cmd_say(args) -> int:
    engine = get_engine(args.engine)
    opts = SynthOptions(
        voice=args.voice or engine.info.voices[0].id,
        speed=args.speed,
        steps=args.steps,
        normalize_numbers=not args.no_normalize_numbers,
        ref_audio=str(args.ref_audio) if args.ref_audio else None,
        ref_text=args.ref_text,
    )
    try:
        engine.validate(opts)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    if opts.ref_audio and engine.info.supports_cloning and not opts.ref_text:
        print("error: --ref-text is required with --ref-audio", file=sys.stderr)
        return 2

    engine.ensure_loaded()
    samples = engine.synthesize(args.text, opts)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(to_wav_bytes(samples))
    print(f"wrote {args.output} ({duration_seconds(samples):.2f}s, {engine.info.id}/{opts.voice})")
    return 0


def _cmd_serve(args) -> int:
    import uvicorn

    if args.preload:
        os.environ["MYANMAR_TTS_PRELOAD"] = args.preload
    if args.no_cache:
        os.environ["MYANMAR_TTS_CACHE"] = str(Path("/dev/null"))

    from .service.app import create_app

    app = create_app(
        cache_enabled=not args.no_cache,
        workers=args.workers,
        preload=args.preload,
    )
    uvicorn.run(app, host=args.host, port=args.port, log_level=args.log_level)
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="myanmar-tts", description="Myanmar text-to-speech engine")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("voices", help="list engines and voices").set_defaults(func=_cmd_voices)

    say = sub.add_parser("say", help="synthesize speech to a WAV file")
    say.add_argument("text")
    say.add_argument("--engine", default="nara")
    say.add_argument("--voice")
    say.add_argument("-o", "--output", type=Path, default=Path("speech.wav"))
    say.add_argument("--speed", type=float, default=1.0)
    say.add_argument("--steps", type=int, default=50)
    say.add_argument("--ref-audio", type=Path)
    say.add_argument("--ref-text")
    say.add_argument("--no-normalize-numbers", action="store_true")
    say.set_defaults(func=_cmd_say)

    serve = sub.add_parser("serve", help="run the HTTP API and web UI")
    serve.add_argument("--host", default="0.0.0.0")
    serve.add_argument("--port", type=int, default=8000)
    serve.add_argument("--preload", default="nara", help="comma separated engine ids, empty to disable")
    serve.add_argument("--workers", type=int, default=1, help="job worker threads")
    serve.add_argument("--no-cache", action="store_true")
    serve.add_argument("--log-level", default="info")
    serve.set_defaults(func=_cmd_serve)

    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)
