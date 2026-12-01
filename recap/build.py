"""Build the client bundle: strip comments, collapse whitespace, encode strings.

Client-side JavaScript can never be made truly unreadable, so this only raises
the cost of casual inspection. Anything that matters (credits, approvals,
payment state, API keys) lives on the server.
"""

import base64
import hashlib
import re
from pathlib import Path

from . import config

STATIC = config.BASE_DIR / "ui" / "static"
DIST = STATIC / "dist"
KEY = b"recap-studio-v1"


def minify_css(source: str) -> str:
    source = re.sub(r"/\*.*?\*/", "", source, flags=re.S)
    source = re.sub(r"\s+", " ", source)
    for pair in (" {", "{ ", " }", "} ", "; ", ", "):
        source = source.replace(pair, pair.strip())
    return source.strip()


def _encode(text: str) -> str:
    raw = text.encode("utf-8")
    mixed = bytes(b ^ KEY[i % len(KEY)] for i, b in enumerate(raw))
    return base64.b64encode(mixed).decode("ascii")


DECODER = (
    "(function(){var K=[%s],TD=window.TextDecoder;"
    "function D(s){var b=atob(s),u=new Uint8Array(b.length);"
    "for(var i=0;i<b.length;i++){u[i]=b.charCodeAt(i)^K[i%%K.length];}"
    "return TD?new TD('utf-8').decode(u):String.fromCharCode.apply(null,u);}"
    "window.__R=D;})();"
)


def _key_ints() -> str:
    return ",".join(str(b) for b in KEY)


def obfuscate_js(source: str) -> str:
    out = []
    index = 0
    length = len(source)
    literal_count = 0
    while index < length:
        char = source[index]
        two = source[index:index + 2]

        if two == "//":
            while index < length and source[index] != "\n":
                index += 1
            continue
        if two == "/*":
            end = source.find("*/", index + 2)
            index = length if end == -1 else end + 2
            continue

        if char in "\"'":
            quote = char
            index += 1
            buffer = []
            while index < length:
                current = source[index]
                if current == "\\":
                    nxt = source[index + 1:index + 2]
                    buffer.append({"n": "\n", "t": "\t", "r": "\r", "0": "\0"}.get(nxt, nxt))
                    index += 2
                    continue
                if current == quote:
                    index += 1
                    break
                buffer.append(current)
                index += 1
            literal = "".join(buffer)
            if literal == "use strict":
                continue
            literal_count += 1
            probe = index
            while probe < length and source[probe] in " \t\n\r":
                probe += 1
            # A literal used as an object key needs computed-key syntax.
            if probe < length and source[probe] == ":":
                out.append('[__R("%s")]' % _encode(literal))
            else:
                out.append('__R("%s")' % _encode(literal))
            continue

        if char == "`":
            end = index + 1
            while end < length and source[end] != "`":
                end += 2 if source[end] == "\\" else 1
            out.append(source[index:end + 1])
            index = end + 1
            continue

        out.append(char)
        index += 1

    body = "".join(out)
    body = re.sub(r"[ \t]+", " ", body)
    body = re.sub(r"\n\s*", "", body)
    return (DECODER % _key_ints()) + body + "\n"


def build() -> dict:
    DIST.mkdir(parents=True, exist_ok=True)
    css = minify_css((STATIC / "app.css").read_text())
    js = obfuscate_js((STATIC / "app.js").read_text())
    (DIST / "app.min.css").write_text(css)
    (DIST / "app.min.js").write_text(js)
    return {
        "css_bytes": len(css),
        "js_bytes": len(js),
        "js_sha256": hashlib.sha256(js.encode()).hexdigest()[:16],
    }


def main() -> None:
    info = build()
    print("built dist/app.min.css (%d B)" % info["css_bytes"])
    print("built dist/app.min.js  (%d B, sha %s)" % (info["js_bytes"], info["js_sha256"]))


if __name__ == "__main__":
    main()
