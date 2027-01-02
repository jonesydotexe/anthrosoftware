"""Verify private demo routes, independent tab state and explicit dispatch."""
import json
from pathlib import Path
import subprocess
import sys
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
registry = json.loads((ROOT / "core/taxonomy.json").read_text("utf8"))
apps = {a["name"]: a["operations"] for d in registry["domains"] for a in d["categories"]}


def smoke(origin):
    def read(path):
        with urllib.request.urlopen(origin + path, timeout=10) as response:
            assert response.status == 200
            assert "script-src 'self'" in response.headers["Content-Security-Policy"]
            return response.read().decode()

    try:
        read("/launch/?url=https://example.invalid/")
    except urllib.error.HTTPError as error:
        assert error.code == 404
    else:
        raise AssertionError("The launcher must reject URL overrides")
    html = read("/launch/")
    assert "unsafe-inline" not in html and "@@" not in html
    model = json.loads(html.split('id="model">')[1].split('</script>')[0])
    assert model["local"] and set(model["purposes"]) == apps.keys()
    assert 'data-mode="local"' in read("/demos/")
    assert read("/demos/play.js").endswith((ROOT / "act/launch/opt-in.js").read_text("utf8"))
    for asset in ("launch.js", "launch.css"):
        assert read("/launch/" + asset)
    assert len(read("/demos/fixtures.jsonl").splitlines()) == 125
    print("Loopback assets and 125 fixtures passed")


def exercise(browser, origin, width):
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": width, "height": 800}, has_touch=width < 500)
    posts, errors = [], []
    context.on("request", lambda req: posts.append(req.url) if req.method == "POST" else None)
    context.on("page", lambda tab: tab.on("pageerror", lambda error: errors.append(str(error))))
    page = context.new_page()
    page.goto(origin + "/launch/#unknown")
    app, link = page.locator("#app"), page.locator("#visit")
    expect(link).to_have_attribute("href", "/demos/#work")
    for invalid in ["", "missing", "../work", "//example.invalid", "constructor", "__proto__"]:
        assert page.evaluate("id => demoPath(id)", invalid) is None
    page.locator("#op").select_option("start")
    page.locator("#apply").click()
    assert len(context.pages) == 1
    names = list(apps) if width > 500 else ["work", "launch", "store"]
    for name in names:
        app.select_option(name)
        expect(link).to_have_attribute("href", "/demos/#" + name)
        number = len(posts)
        with context.expect_page() as opened:
            if width < 500:
                link.tap()
            else:
                link.press("Enter")
        demo = opened.value
        expect(demo.locator("#connection")).to_have_text("Local engine connected")
        expect(demo.locator("#panel > h2")).to_have_text(name)
        expect(demo.locator("#enable-live")).to_be_visible()
        assert demo.url == origin + "/demos/#" + name
        assert demo.evaluate("window.opener === null")
        assert demo.locator('#panel select[aria-label="Operation"] option').evaluate_all(
            "items => items.map(item => item.value)") == apps[name]
        assert page.evaluate("state") == {"work": "active"}
        assert len(posts) == number
        if name == "work":
            demo.get_by_text("All operations · JSON editor", exact=True).click()
            demo.locator('#panel select[aria-label="Operation"]').select_option("calculate")
            demo.locator('textarea[aria-label="JSON input"]').fill(
                '{"document":"4 5","instructions":{"operator":"sum"}}')
            assert len(posts) == number
            demo.get_by_role("button", name="Run operation", exact=True).click()
            result = demo.locator("#panel details .result pre").last
            expect(result).to_be_visible()
            assert json.loads(result.text_content())["revised_document"] == "9"
            demo.locator("#enable-live").click()
            expect(demo.locator(".play .signal")).to_have_text("work edit")
            page.locator("#op").select_option("close")
            page.locator("#apply").click()
            assert page.evaluate("state") == {} and not demo.is_closed()
            page.locator("#undo").click()
            assert page.evaluate("state") == {"work": "active"} and not demo.is_closed()
        demo.close()
    assert posts == [origin + "/demos/run"] * 2, posts
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    context.close()
    print(width, len(names), "local routes passed")


if __name__ == "__main__":
    with subprocess.Popen([sys.executable, str(ROOT / "act/launch/serve.py")],
                          stdout=subprocess.PIPE, text=True) as runner:
        try:
            address = runner.stdout.readline().strip()
            assert address.startswith("http://127.0.0.1:") and address.endswith("/launch/")
            origin = address.removesuffix("/launch/")
            smoke(origin)
            if "--runner-only" not in sys.argv:
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    chromium = pw.chromium.launch()
                    for size in (1280, 393, 320):
                        exercise(chromium, origin, size)
                    chromium.close()
        finally:
            runner.terminate()
