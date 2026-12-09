"""Loopback preview of the working tree as the public edition would serve it.

Pages are read straight from the repository, with the shared navigation tags the
build adds and the same Content-Security-Policy as the deployed site. Nothing is
copied, so several previews can run while pages are being edited.

    python scripts/serve-source.py --port 5205
"""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import runpy
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
NAVIGATION = runpy.run_path(str(Path(__file__).with_name("build-portfolio.py")))["NAVIGATION"]
POLICY = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
          "img-src 'self' data: https://i.ytimg.com; font-src 'self'; "
          "frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; "
          "frame-ancestors 'none'; form-action 'none'")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if any(part.startswith(".") for part in path.split("/") if part):
            self.send_error(404)
            return
        page = ROOT / path.lstrip("/")
        if page.is_dir():
            page /= "index.html"
        if page.suffix != ".html" or not page.is_file():
            super().do_GET()
            return
        body = page.read_text(encoding="utf-8").replace("</head>", NAVIGATION + "\n</head>", 1).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", POLICY)
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=5205)
    args = parser.parse_args()
    print(f"Working tree preview: http://127.0.0.1:{args.port}/", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
