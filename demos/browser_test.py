"""Browser acceptance for project-prefix static catalog and private runner."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect
from serve import make_server, ROOT

class QuietStatic(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def start(server):
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_port}"

with tempfile.TemporaryDirectory() as tmp:
    # Mirror GitHub Pages project-prefix deployment; links must stay relative.
    (Path(tmp) / "anthrosoftware").symlink_to(ROOT, target_is_directory=True)
    static = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietStatic, directory=tmp))
    runner = make_server(0)
    prefix = start(static) + "/anthrosoftware/"
    live = start(runner) + "/demos/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1440, "height": 1000})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            requests = []
            page.context.on("request", lambda request: requests.append(request.url))
            page.goto(prefix)
            expect(page.get_by_role("link", name="Think demo", exact=True)).to_have_attribute("href", "apps/think/")
            page.get_by_role("link", name="Application demos").click()
            expect(page.locator("#connection")).to_have_text("Catalog · local execution only")
            expect(page.locator(".apps button")).to_have_count(25)
            page.get_by_role("button", name="think", exact=True).click()
            expect(page.locator("#panel")).to_contain_text("L3")
            expect(page.locator("#panel")).to_contain_text("python3 demos/serve.py")
            def check_think_launch():
                link = page.get_by_role("link", name="Open structured thinking map")
                expect(link).to_have_attribute("href", "../apps/think/")
                expect(link).to_have_attribute("target", "_blank")
                with page.expect_popup() as popup:
                    link.click()
                think = popup.value
                think.on("pageerror", lambda error: errors.append(str(error)))
                expect(think.locator("#rose-status")).to_contain_text("1042 vocabulary records")
                think.locator("#example").click()
                expect(think.locator("#mapview")).to_be_visible()
                card = think.locator('#mapview [data-node-id="index"]')
                editor = think.locator("#mapview .map-inspector textarea").first
                editor.fill("Launcher integration check")
                expect(card).to_contain_text("Launcher integration check")
                before = card.evaluate("e => parseInt(e.style.left)")
                card.focus()
                card.press("Alt+ArrowRight")
                assert card.evaluate("e => parseInt(e.style.left)") == before + 16
                think.close()
            check_think_launch()
            assert not any(url.endswith(("/session", "/run", "/fixtures.jsonl")) for url in requests), requests
            with page.expect_popup() as popup:
                page.get_by_role("link", name="Mytho").click()
            mytho = popup.value
            expect(mytho.get_by_role("link", name="AnthroSoftware applications")).to_have_attribute("href", "../../")
            expect(mytho.get_by_role("link", name="Application demos")).to_have_attribute("href", "../../demos/")
            mytho.get_by_role("link", name="development", exact=True).click()
            expect(mytho.get_by_role("link", name="Think demo", exact=True)).to_have_attribute("href", "../../apps/think/")
            mytho.close()
            page.goto(live)
            expect(page.locator("#connection")).to_have_text("Local engine connected")
            expect(page.locator(".apps button")).to_have_count(25)
            page.get_by_role("button", name="Run decision workflow").click()
            expect(page.locator(".outcome")).to_have_text("Supplier A")
            expect(page.locator(".step")).to_have_count(5)
            page.get_by_label("A days", exact=True).fill("6")
            page.get_by_role("button", name="Run decision workflow").click()
            expect(page.locator(".outcome")).to_have_text("Supplier B")
            page.get_by_label("B days", exact=True).fill("6")
            page.get_by_role("button", name="Run decision workflow").click()
            expect(page.locator(".outcome")).to_have_text("Deferred")
            page.get_by_role("button", name="Reset scenario").click()
            page.get_by_label("A days", exact=True).fill("")
            page.get_by_role("button", name="Run decision workflow").click()
            expect(page.locator(".outcome")).to_have_text("Supplier B")
            page.get_by_role("button", name="think", exact=True).click()
            check_think_launch()
            page.get_by_label("Operation", exact=True).select_option("understand")
            page.get_by_role("button", name="Run operation").click()
            expect(page.locator(".result pre")).to_contain_text("interpretations")
            page.get_by_label("JSON input").fill("{}")
            page.get_by_role("button", name="Run operation").click()
            expect(page.locator(".error")).to_be_visible()
            page.get_by_role("button", name="Reset example").click()
            page.get_by_role("button", name="Run operation").click()
            expect(page.locator(".result pre")).to_contain_text("interpretations")
            page.keyboard.press("Control+k")
            expect(page.locator("#search")).to_be_focused()
            page.locator("#search").fill("learn")
            expect(page.get_by_role("button", name="learn", exact=True)).to_be_visible()
            page.locator("#search").fill("")
            page.get_by_role("button", name="Dark mode").click()
            expect(page.locator("body")).to_have_class("dark")
            page.set_viewport_size({"width":390,"height":844})
            page.get_by_role("button", name="portray", exact=True).click()
            page.get_by_label("Operation", exact=True).select_option("draw")
            source = '{"scene":{"places":[{"id":"a","name":"<b>Sea</b>"},{"id":"b"},{"id":"c"}],"links":[["a","b"]]}}'
            page.get_by_label("JSON input").fill(source)
            page.get_by_role("button", name="Run operation").click()
            preview = page.locator(".map-preview")
            expect(preview.locator("circle")).to_have_count(3)
            expect(preview.locator("line")).to_have_count(1)
            expect(preview.locator("li").first).to_have_text("<b>Sea</b> · Links to 2")
            expect(preview.locator("li").last).to_contain_text("Isolated")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_label("JSON input").fill("{}")
            with page.expect_download() as download:
                page.get_by_role("button", name="Save input JSON").click()
            assert download.value.path().read_text() == source + "\n"
            page.get_by_role("button", name="Reset example").click()
            expect(preview).to_have_count(0)
            page.get_by_role("button", name="simulate", exact=True).click()
            page.get_by_label("Operation", exact=True).select_option("experiment")
            editor = page.get_by_label("JSON input")
            original = editor.input_value()
            for key, value in [("initial","5"), ("runs","2"), ("seed","7"), ("steps","3"),
                               ("noise","0"), ("Deltas (comma-separated)","-1, 2")]:
                page.get_by_label(key, exact=True).fill(value)
            run = page.get_by_role("button", name="Run operation")
            run.press("Enter")
            comparison = page.locator(".simulation")
            expect(comparison).to_contain_text("Synthetic outcome")
            expect(comparison).to_contain_text("Seeds · 7, 8")
            expect(comparison.locator("td")).to_have_text(["-1","2","2","2, 2","2","11","11","11, 11"])
            expect(editor).to_have_value(original)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            history = page.locator(".result pre").inner_text()
            editor.fill("{}")
            for kind in ["original","replay"]:
                with page.expect_download() as download:
                    page.get_by_role("button", name=f"Save {kind} JSON").click()
                saved = download.value.path().read_text()
                if kind == "original":
                    assert saved == original
            page.get_by_label("runs", exact=True).fill("33")
            run.click()
            expect(page.locator(".result .error")).to_be_visible()
            page.get_by_role("button", name="Reset example").click()
            editor.fill(saved)
            run.click()
            expect(page.locator(".result pre")).to_have_text(history)
            for width, height in [(390, 844), (768, 1024), (1440, 1000)]:
                page.set_viewport_size({"width": width, "height": height})
                page.get_by_role("button", name="Choice · decision workflow").click()
                page.get_by_role("button", name="Run decision workflow").click()
                expect(page.locator(".outcome")).to_have_text("Supplier A")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            browser.close()
            print("Browser: static navigation, 25 entries, real Choice outcomes, Think JSON, reset/errors, keyboard and responsive viewports passed")
    finally:
        runner.shutdown(); runner.server_close()
        static.shutdown(); static.server_close()
