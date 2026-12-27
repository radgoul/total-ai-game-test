"""Starts Sky Hop on this PC only and opens it in the browser. Usage: play.py [port] [--no-browser]"""
import os
import sys
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
args = [a for a in sys.argv[1:] if a.isdigit()]
PORTS = [int(args[0])] if args else [8765, 8766, 8767, 8768]


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.wav': 'audio/wav'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=HERE, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *a):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128      # the game asks for many files at once
    allow_reuse_address = False   # so two games never share one address
    daemon_threads = True


def already_running(port):
    try:
        return b'Sky Hop: Special Delivery' in urllib.request.urlopen(f'http://127.0.0.1:{port}/', timeout=1).read(2000)
    except OSError:
        return False


def main():
    show = '--no-browser' not in sys.argv
    for port in PORTS:
        url = f'http://127.0.0.1:{port}/'
        try:
            server = Server(('127.0.0.1', port), Handler)
        except OSError:
            if show and already_running(port):
                webbrowser.open(url)
                return
            continue
        print(f'\n  Sky Hop is running at {url}\n\n  Keep this window open while you play.\n  Close it when you are done.\n', flush=True)
        if show:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        return
    print('Sky Hop could not start. Restart the PC and try again.')
    sys.exit(1)


main()
