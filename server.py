"""Local-only Book Workshop server. Generation is opt-in and disabled by default."""
import hmac
import json
import os
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
PORT = int(os.getenv("BOOK_PORT", "8137"))
KEY = os.getenv("OPENAI_API_KEY")
TOKEN = os.getenv("BOOK_PASSWORD")
LOCK = threading.Lock()
REQUESTS = []
PUBLIC = {"index.html", "player.html", "player.js", "editor.css", "editor.js", "formats.js", "reader.js", "demo.js"}


class Workshop(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if path == ROOT:
            path = ROOT / "index.html"
        if not (path in [ROOT / f for f in PUBLIC] or
                (path.is_file() and any(ROOT / f in path.parents for f in ("assets", "vendor")))):
            return self.send_error(404)
        return super().send_head()

    def reply(self, status, data=None):
        body = json.dumps(data or {}).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if urlsplit(self.path).path != "/api/illustrate":
            return self.reply(404)
        if not KEY or not TOKEN:
            return self.reply(503)
        if self.headers.get("Origin") not in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"):
            return self.reply(403)
        if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + TOKEN).encode()):
            return self.reply(401)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 32000:
                return self.reply(413)
            data = json.loads(self.rfile.read(length))
            prompt, style, size = data["prompt"], data["style"], data["size"]
            if not isinstance(prompt, str) or not 1 <= len(prompt.strip()) <= 4000:
                return self.reply(400)
            if style not in ("storybook", "watercolor", "pixel art") or size not in (
                    "1024x1024", "1024x1536", "1536x1024"):
                return self.reply(400)
        except (ValueError, KeyError, TypeError):
            return self.reply(400)
        with LOCK:
            now = time.monotonic()
            REQUESTS[:] = [stamp for stamp in REQUESTS if stamp > now - 3600]
            if len(REQUESTS) >= 10:
                return self.reply(429)
            REQUESTS.append(now)
        payload = {"model": os.getenv("BOOK_IMAGE_MODEL", "gpt-image-2.5-flare"),
                   "prompt": f"Book illustration, {style}. {prompt}", "size": size}
        req = Request("https://api.openai.com/v1/images/generations",
                      data=json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json", "Authorization": "Bearer " + KEY})
        try:
            with urlopen(req, timeout=180) as result:
                image = json.load(result)["data"][0]["b64_json"]
            self.reply(200, {"src": "data:image/png;base64," + image})
        except (OSError, KeyError, TypeError, IndexError, ValueError):
            self.reply(502)


if __name__ == "__main__":
    print(f"http://127.0.0.1:{PORT}/", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Workshop).serve_forever()
