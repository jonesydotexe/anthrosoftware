"""Private Store UI using the shared loopback runner and CLI."""
from pathlib import Path
import importlib.util
import argparse

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("store_runner", HERE.parents[1] / "demos/serve.py")
serve = importlib.util.module_from_spec(spec)
spec.loader.exec_module(serve)

ASSETS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/store.css": ("store.css", "text/css"),
    "/store.mjs": ("store.mjs", "text/javascript"),
    "/snapshot.mjs": ("snapshot.mjs", "text/javascript"),
}


class StoreHandler(serve.Handler):
    def do_GET(self):
        if self.path == "/demos/session":
            return super().do_GET()
        if not self.valid_host():
            return self.send_json(403, {"error": "Loopback host required"})
        if self.server.with_work:
            work = HERE.parent / "work"
            if self.path == "/work.mjs":
                return self.send_bytes(200, (work / "work.mjs").read_bytes(), "text/javascript")
            if self.path == "/":
                page = (HERE / "index.html").read_bytes()
                page = page.replace(b"<title>Store", b"<title>Work + Store")
                page = page.replace(b"<main>", b"<main>" + (work / "panel.html").read_bytes(), 1)
                return self.send_bytes(200, page, "text/html; charset=utf-8")
        if self.path not in ASSETS:
            return self.send_json(404, {"error": "Not found"})
        filename, mime = ASSETS[self.path]
        self.send_bytes(200, (HERE / filename).read_bytes(), mime)


def server(with_work=False):
    allowed = {"store", "work"} if with_work else {"store"}
    serve.COMMANDS = {pair for pair in serve.COMMANDS if pair[0] in allowed}
    http = serve.ThreadingHTTPServer(("127.0.0.1", 0), StoreHandler)
    http.with_work = with_work
    return http


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", action="store_true", help="Include the Work editor and handler")
    with server(parser.parse_args().work) as http:
        print(f"http://127.0.0.1:{http.server_port}/", flush=True)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
