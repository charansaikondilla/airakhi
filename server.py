#!/usr/bin/env python3
"""
Local server for the Digital Rakhi app.

    python server.py

Then open http://localhost:8000 — it opens by itself, straight into
ar_rakhi_premium.html (the current build — style picker, hand-responsive
sizing, Flower Charm). ar_rakhi_link.html is kept as the earlier, simpler
build; open it directly by name if you specifically want it.

Why this is needed at all: browsers refuse to read the .glb models over a
file:// path, and getUserMedia() only runs on a secure origin. http://localhost
counts as secure, so serving the folder fixes both at once.
"""

import http.server
import socketserver
import os
import sys
import threading
import webbrowser
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parent
FIRST_PORT = 8000
PORT_TRIES = 12


class Handler(http.server.SimpleHTTPRequestHandler):
    # guess_type() must return a plain string here, not a (type, encoding)
    # tuple — the base class feeds it straight into send_header().
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json",
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".wasm": "application/wasm",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIRECTORY), **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        # MediaPipe and the model are large; let them cache, but never the page.
        if self.path.endswith((".html", "/")):
            self.send_header("Cache-Control", "no-store")
        else:
            self.send_header("Cache-Control", "public, max-age=3600")
        super().end_headers()

    def do_GET(self):
        if self.path in ("/", ""):
            self.path = "/ar_rakhi_premium.html"
        return super().do_GET()

    def log_message(self, fmt, *args):
        msg = fmt % args
        if " 200 " in msg or " 206 " in msg or " 304 " in msg:
            return  # quiet on success; only problems are worth printing
        sys.stderr.write(f"  {msg}\n")


def preflight():
    problems = []
    if not (DIRECTORY / "ar_rakhi_premium.html").is_file():
        problems.append("ar_rakhi_premium.html is missing from this folder")
    for name, style in (("rakhi-1.glb", "Woven Cord"), ("rakhi-2.glb", "Flower Charm")):
        glb = DIRECTORY / name
        if not glb.is_file():
            problems.append(f"{name} is missing — the {style} style will fall back to a placeholder")
        elif glb.stat().st_size < 1000:
            problems.append(f"{name} looks truncated")
    return problems


def serve():
    last = None
    for port in range(FIRST_PORT, FIRST_PORT + PORT_TRIES):
        try:
            socketserver.TCPServer.allow_reuse_address = True
            httpd = socketserver.TCPServer(("", port), Handler)
        except OSError as exc:
            last = exc
            continue

        url = f"http://localhost:{port}"
        print("\n  Digital Rakhi — local server")
        print("  " + "-" * 46)
        print(f"  serving   {DIRECTORY}")
        print(f"  open      {url}")
        for p in preflight():
            print(f"  note      {p}")
        print("\n  Pick 'Try it on myself' to see it work with just this device.")
        print("  Ctrl+C to stop.\n")

        threading.Timer(0.7, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n  stopped\n")
        finally:
            httpd.server_close()
        return 0

    print(f"\n  Could not bind any port in "
          f"{FIRST_PORT}-{FIRST_PORT + PORT_TRIES - 1}: {last}\n")
    return 1


if __name__ == "__main__":
    os.chdir(DIRECTORY)
    sys.exit(serve())
