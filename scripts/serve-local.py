"""Loopback-only static preview; no dependencies, external APIs or secrets."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
import time
from urllib.parse import unquote, urlsplit

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'.local-preview'/'public'


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.pdf': 'application/pdf', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'}

    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(PUBLIC),**kwargs)

    def public_path(self):
        if any(part.startswith('.') for part in unquote(urlsplit(self.path).path).split('/') if part):
            self.send_error(404)
            return False
        return True

    def send_error(self, code, message=None, explain=None):
        """Serve the site's 404.html for missing paths, like GitHub Pages does."""
        page = PUBLIC / '404.html'
        if code != 404 or not page.is_file():
            return super().send_error(code, message, explain)
        body = page.read_bytes()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def do_GET(self):
        if self.public_path():super().do_GET()

    def do_HEAD(self):
        if self.public_path():super().do_HEAD()

    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','strict-origin-when-cross-origin')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        super().end_headers()

    def log_message(self,*args):
        pass


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=5190)
    parser.add_argument('--stop',action='store_true')
    args=parser.parse_args()
    stage=ROOT/'.local-preview';stage.mkdir(exist_ok=True)
    stop=stage/f'{args.port}.stop'
    if args.stop:
        stop.touch();print('Requested shutdown of this portfolio preview.');return
    if not (PUBLIC/'index.html').is_file():
        parser.error('Run python scripts/build-portfolio.py first.')
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    stop.unlink(missing_ok=True)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    print(f'Portfolio preview: http://127.0.0.1:{args.port}/',flush=True)
    try:
        while not stop.exists():time.sleep(.25)
    except KeyboardInterrupt:
        pass
    finally:
        server.shutdown();server.server_close();thread.join(timeout=3)


if __name__=='__main__':main()
