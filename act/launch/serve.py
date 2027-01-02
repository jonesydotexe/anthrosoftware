"""Add Launch to a private instance of the registered demo server."""
from contextlib import contextmanager
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from build import HERE, ROOT, render


@contextmanager
def local_server():
    spec = importlib.util.spec_from_file_location("launch_runner", ROOT / "demos/serve.py")
    runner = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(runner)
    with TemporaryDirectory() as directory:
        index = Path(directory) / "launch.html"
        index.write_text(render(local=True), encoding="utf8")
        demo = Path(directory) / "demo.html"
        markup = runner.FILES["/demos/"][0].read_text("utf8")
        if markup.count('data-mode="browser"') != 1:
            raise ValueError("Missing demo mode hook")
        demo.write_text(markup.replace('data-mode="browser"',
                                       'data-mode="local" data-manual="true"'), encoding="utf8")
        runner.FILES.update({
            "/demos/": (demo, "text/html; charset=utf-8"),
            "/launch/": (index, "text/html; charset=utf-8"),
            "/launch/launch.js": (HERE / "launch.js", "text/javascript"),
            "/launch/launch.css": (HERE / "launch.css", "text/css"),
        })
        with runner.make_server(0) as http:
            fixtures = {json.loads(line)["command"] for line in http.fixtures.splitlines()}
            if fixtures != {f"{app} {op}" for app, op in runner.COMMANDS}:
                raise ValueError("Local demo fixtures disagree with registered commands")
            if any(not path.is_file() for route, (path, _) in runner.FILES.items()
                   if route.startswith("/demos/")):
                raise FileNotFoundError("Local demo assets missing")
            yield http


if __name__ == "__main__":
    with local_server() as server:
        print(f"http://127.0.0.1:{server.server_port}/launch/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
