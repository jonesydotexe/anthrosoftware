"""Serve only staged public files and check browser and HTTP boundaries."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from pages import stage

BLOCKED = (
    "demos/serve.py", "demos/session", "demos/browser_test.py", "tools/streams.py", "anthro",
    ".env", ".git/config", ".github/workflows/validate.yml", "AGENTS.md",
    "tests/test_pages.py", "scripts/pages.py", "context/control.py",
    "demos/fixtures.jsonl", "demos/run", "apps/think/tests/browser.mjs",
    "workstations/desktop.sh", "README.md", "private.json", "backup.zip", "app.js.map",
)


def verify(root, base, inventory):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        errors = []
        page.on("requestfailed", lambda req: errors.append(req.url) if req.resource_type == "script" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        for route in ("", "dashboard/", "mytho/site/", "demos/", "apps/think/"):
            assert page.goto(base + route, wait_until="networkidle").ok, route
            assert page.locator("body").inner_text().strip(), route
            if not route:
                assert page.locator("#matrix article").count() == 5
            for link in page.locator("a[href]").evaluate_all("els => els.map(e => e.href)"):
                if link.startswith(base):
                    assert page.request.get(link).ok, link
        assert not errors, errors
        for name in inventory:
            response = page.request.get(base + name)
            assert response.ok and response.body() == (root / name).read_bytes(), name
        for name in BLOCKED:
            assert page.request.get(base + name).status == 404, name
        print(f"5 routes, {len(inventory)} exact files, {len(BLOCKED)} exclusions passed")
        browser.close()


if __name__ == "__main__":
    with TemporaryDirectory() as temp:
        root = Path(temp) / "site"
        inventory = stage(root)
        handler = partial(SimpleHTTPRequestHandler, directory=str(root))
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                verify(root, f"http://127.0.0.1:{server.server_port}/", inventory)
            finally:
                server.shutdown()
