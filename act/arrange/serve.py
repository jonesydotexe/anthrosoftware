"""Run only Arrange on an ephemeral loopback port."""
from pathlib import Path
import importlib.util

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("arrange_runner", HERE.parents[1] / "demos/serve.py")
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
runner.COMMANDS = {pair for pair in runner.COMMANDS if pair[0] == "arrange"}
ASSETS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/layout.css": ("layout.css", "text/css"),
    "/layout.mjs": ("layout.mjs", "text/javascript"),
}


class Handler(runner.Handler):
    def do_GET(self):
        if self.path == "/demos/session":
            return super().do_GET()
        if not self.valid_host():
            return self.send_json(403, {"error": "Loopback host required"})
        if self.path not in ASSETS:
            return self.send_json(404, {"error": "Not found"})
        name, mime = ASSETS[self.path]
        self.send_bytes(200, (HERE / name).read_bytes(), mime)


if __name__ == "__main__":
    with runner.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as http:
        print(f"http://127.0.0.1:{http.server_port}/", flush=True)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
