"""Browser acceptance for project-prefix Pyodide demos and private runner."""
import functools
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect
from serve import make_server, ROOT, COMMANDS, invoke
from test_expedition import check_expedition
from test_missions import check_missions
from test_showcase import check_showcase, check_journey_showcase

sys.path.insert(0, str(ROOT / "scripts"))
from pages import stage


def parity(page, examples):
    rows = [json.loads(line) for line in examples.splitlines()]
    assert len(rows) == len(COMMANDS) == 125
    assert {tuple(row["command"].split()) for row in rows} == COMMANDS
    assert page.evaluate("fixtures") == {row["command"]: row["input"] for row in rows}
    for row in rows:
        app, op = row["command"].split()
        expected = invoke(app, op, row["input"])
        actual = page.evaluate("([app,op,input]) => run(app,op,input)", [app, op, row["input"]])
        assert json.dumps(actual, sort_keys=True) == json.dumps(expected, sort_keys=True), (app, op, actual, expected)
    print("125/125 Pyodide results match native CLI JSON", flush=True)


class QuietStatic(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def start(server):
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_port}"

with tempfile.TemporaryDirectory() as tmp:
    # Mirror GitHub Pages project-prefix deployment; links must stay relative.
    project = Path(tmp) / "anthrosoftware"
    stage(project)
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
            expect(page.locator("#connection")).to_have_text("Python ready · in browser", timeout=90000)
            expect(page.locator(".headline")).to_contain_text("leads")
            parity(page, runner.fixtures)
            expect(page.locator("#offline")).to_have_text("Demos available offline", timeout=30000)
            page.context.set_offline(True)
            try:
                page.reload()
                expect(page.locator(".headline")).to_contain_text("leads", timeout=30000)
                page.get_by_text("Try another", exact=True).click()
                expect(page.locator(".headline")).to_have_text("Train leads")
                print("Offline reload and edited ranking passed", flush=True)
                page.set_viewport_size({"width": 390, "height": 844})
                check_expedition(page)
                offline_reports = check_missions(page)
                offline_tour = check_showcase(page)
                offline_stories = check_journey_showcase(page)
                page.set_viewport_size({"width": 1440, "height": 1000})
            finally:
                page.context.set_offline(False)
            expect(page.locator(".apps button")).to_have_count(25)
            page.get_by_role("button", name="think", exact=True).click()
            expect(page.locator(".signal")).to_have_text("think question")
            assert page.url.endswith("/demos/#think")
            page.reload()
            expect(page.locator(".signal")).to_have_text("think question", timeout=90000)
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
            def preview(name):
                expect(page.locator(".play > details")).to_be_visible()
                calls = json.loads(page.locator(".play pre").text_content())
                assert any(c["app"] == name and c["result"] for c in calls), name
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
                return page.locator(".display").inner_html()

            def check_all_demos():
                page.set_viewport_size({"width": 390, "height": 844})
                for name in page.locator(".apps button").all_text_contents():
                    page.get_by_role("button", name=name, exact=True).click()
                    before = preview(name)
                    page.get_by_text("Try another", exact=True).click()
                    assert preview(name) != before, name
                    page.get_by_text("Reset demo", exact=True).click()
                    assert preview(name) == before, name
                page.get_by_role("button", name="explore", exact=True).click()
                preview("explore")
                panel = page.locator(".play")
                panel.get_by_role("combobox", name="Map layout", exact=True).select_option("split")
                preview("explore")
                expect(panel.locator(".headline")).to_have_text("No route from Quay to Tower")
                expect(panel.locator("svg circle")).to_have_count(4)
                expect(panel.locator("svg line")).to_have_count(2)
                panel.get_by_role("combobox", name="Start", exact=True).select_option("Tower")
                preview("explore")
                expect(panel.locator(".display")).to_contain_text("0 of 5 steps · no exits")
                expect(panel.locator(".headline")).to_have_text("Tower")
                panel.get_by_role("combobox", name="Map layout", exact=True).select_option("ring")
                panel.get_by_role("combobox", name="Destination", exact=True).select_option("Quay")
                preview("explore")
                expect(panel.locator(".headline")).to_have_text("Tower → Quay")
                trace = panel.locator("pre")
                original = json.loads(trace.text_content())
                assert original[-1]["operation"] == "wander"
                assert len(original[-1]["result"]["paths"][0]) == 6
                seed = panel.get_by_role("slider", name="Walk seed")
                seed.press("ArrowRight")
                preview("explore")
                assert json.loads(trace.text_content())[-1]["input"]["seed"] == 8
                seed.press("ArrowLeft")
                preview("explore")
                assert json.loads(trace.text_content()) == original
                page.set_viewport_size({"width": 1440, "height": 1000})

            check_all_demos()
            page.locator("#workflow").click()
            page.get_by_role("button", name="Run decision workflow").click()
            expect(page.locator(".outcome")).to_have_text("Supplier A")
            assert not any(url.endswith(("/session", "/run", "/fixtures.jsonl")) for url in requests)
            print("25/25 static demos changed and reset successfully", flush=True)
            page.goto(live)
            expect(page.locator("#connection")).to_have_text("Local engine connected")
            expect(page.locator(".apps button")).to_have_count(25)
            preview("weigh")
            page.get_by_text("Try another", exact=True).click()
            preview("weigh")
            page.get_by_text("Use ranking in Decide →").click()
            preview("decide")
            expect(page.locator(".headline")).to_have_text("Train")
            page.get_by_text("Review this choice →").click()
            preview("review")
            expect(page.locator(".display")).to_contain_text("option mismatch")
            with page.expect_download() as download:
                page.get_by_text("Save run", exact=True).click()
            assert json.loads(download.value.path().read_text("utf8"))[0]["input"]["decision"]["option"] == "Train"
            check_expedition(page)
            native_reports = check_missions(page)
            assert native_reports == offline_reports, "Journey results differ between native Python and Pyodide"
            native_tour = check_showcase(page)
            assert check_journey_showcase(page) == offline_stories, "Journey Showcase engines differed"
            assert native_tour == offline_tour, "Showcase inputs or results differed between engines"
            check_all_demos()
            page.set_viewport_size({"width": 390, "height": 844})
            page.get_by_role("button", name="create", exact=True).click()
            preview("create")
            brief = page.get_by_label("World brief")
            brief.fill("Northern <b>harbour</b>")
            page.get_by_label("Map layout").select_option("ring")
            expect(page.locator(".display li")).to_have_count(4)
            expect(page.locator(".display b")).to_have_count(0)
            first = json.loads(page.locator(".play pre").text_content())[0]
            page.get_by_text("Keep A", exact=True).click()
            expect(page.get_by_text("Keep A", exact=True)).to_be_disabled()
            page.locator('input[type="range"]').press("ArrowRight")
            preview("create")
            second = json.loads(page.locator(".play pre").text_content())[0]
            assert first["input"]["constraints"]["seed"] + 1 == second["input"]["constraints"]["seed"]
            page.get_by_text("Keep B", exact=True).click()
            brief.fill("")
            expect(page.get_by_text("Open in Portray")).to_have_count(0)
            page.get_by_text("Reopen A").click()
            preview("create")
            assert json.loads(page.locator(".play pre").text_content())[0] == first
            page.get_by_text("Open in Portray").click()
            assert json.loads(page.get_by_label("JSON input").input_value()) == {"scene":first["result"]}
            page.get_by_role("button", name="Run operation").click()
            expect(page.locator(".map-preview line")).to_have_count(4)
            page.get_by_role("button", name="create", exact=True).click()
            page.get_by_text("Reopen B").click()
            preview("create")
            assert json.loads(page.locator(".play pre").text_content())[0] == second
            page.get_by_text("Clear A", exact=True).click()
            expect(page.get_by_text("Keep A", exact=True)).to_be_enabled()
            page.set_viewport_size({"width": 1440, "height": 1000})
            page.locator("#workflow").click()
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
            page.get_by_text("All operations · JSON editor").click()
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
            page.get_by_text("All operations · JSON editor").click()
            page.get_by_label("Operation", exact=True).select_option("draw")
            source = '{"scene":{"places":[{"id":"a","name":"<b>Sea</b>"},{"id":"b"},{"id":"c"}],"links":[["a","b"]]}}'
            page.get_by_label("JSON input").fill(source)
            page.get_by_role("button", name="Run operation").click()
            map_preview = page.locator(".map-preview")
            expect(map_preview.locator("circle")).to_have_count(3)
            expect(map_preview.locator("line")).to_have_count(1)
            expect(map_preview.locator("li").first).to_have_text("<b>Sea</b> · Links to 2")
            expect(map_preview.locator("li").last).to_contain_text("Isolated")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_label("JSON input").fill("{}")
            with page.expect_download() as download:
                page.get_by_role("button", name="Save input JSON").click()
            assert download.value.path().read_text() == source + "\n"
            page.get_by_role("button", name="Reset example").click()
            expect(map_preview).to_have_count(0)
            page.get_by_role("button", name="simulate", exact=True).click()
            preview("simulate")
            expect(page.get_by_text("Synthetic preview", exact=True)).to_be_visible()
            live = page.locator(".display").inner_html()
            page.get_by_text("All operations · JSON editor").click()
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
            assert page.locator(".display").inner_html() == live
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
            print("Browser: Pyodide, private runner, Choice, Think, JSON, errors, keyboard and responsive checks passed")
    finally:
        runner.shutdown(); runner.server_close()
        static.shutdown(); static.server_close()
