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
from test_express_access import check_express_access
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


def check_learn(browser, live):
    page = browser.new_page(viewport={"width": 360, "height": 800}, has_touch=True)
    page.set_default_timeout(5000)
    page.goto(live)
    expect(page.locator("#connection")).to_have_text("Local engine connected")
    page.fill("#search", "learn")
    page.get_by_role("button", name="learn", exact=True).tap()
    expect(page.locator(".play > details")).to_be_visible()
    page.get_by_role("link", name="Open Learn workspace").tap()
    expect(page.locator("#answer")).to_be_empty()
    page.locator("#study").tap()
    expect(page.locator("#answer")).to_contain_text("comí")
    page.locator("#read").tap()
    expect(page.locator("#answer")).to_be_empty()
    expect(page.locator("#session")).to_be_enabled()
    page.fill("#date", "2028-02-28")
    page.fill("#response", " COMÍ ")
    page.locator("#response").press("Enter")
    expect(page.locator("#feedback")).to_contain_text("Correct. Practice only")
    expect(page.locator("#log")).to_be_empty()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for i, (date, response, due, streak) in enumerate([
        ("2028-02-28", "comí", "2028-02-29", 1),
        ("2028-02-28", "comí", "2028-02-29", 1),
        ("2028-02-29", "comí", "2028-03-03", 2),
        ("2028-03-03", "comí", "2028-03-10", 3),
        ("2028-03-04", "comería", "2028-03-05", 0),
    ]):
        page.fill("#date", date)
        page.fill("#response", response)
        page.locator('[value="master"]' if i == 3 else '[value="apply"]').tap()
        expect(page.locator("#log li")).to_have_count(i+1)
        expect(page.locator("#due")).to_contain_text(f"{due} · Streak {streak}")
        if i == 3:
            expect(page.locator("#feedback")).to_contain_text("milestone reached")
    page.set_viewport_size({"width": 1280, "height": 900})
    page.fill("#date", "2028-03-01")
    page.fill("#response", "comí")
    page.locator('[value="apply"]').click()
    expect(page.locator("#feedback")).to_contain_text("last recorded review")
    page.click("summary")
    page.fill("#prompt", "<em>Literal</em>")
    page.fill("#key", "private answer")
    page.click("#create button")
    expect(page.locator("#question")).to_have_text("<em>Literal</em>")
    expect(page.locator("#log")).to_be_empty()
    page.fill("#response", "omitted response")
    with page.expect_download() as download:
        page.click("#save")
    path = download.value.path()
    assert "omitted response" not in path.read_text(encoding="utf-8")
    page.reload()
    restored = {"name": "learn.json", "mimeType": "application/json", "buffer": path.read_bytes()}
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.set_input_files("#load", restored)
    expect(page.locator("#notice")).to_have_text("Restore cancelled.")
    expect(page.locator("#log")).to_be_empty()
    page.once("dialog", lambda dialog: dialog.accept())
    page.set_input_files("#load", restored)
    expect(page.locator("#log li")).to_have_count(5)
    damaged = json.loads(path.read_bytes())
    damaged["cards"][0]["reviews"][0]["due"] = "2028-02-30"
    page.set_input_files("#load", dict(restored, buffer=json.dumps(damaged).encode()))
    expect(page.locator("#notice")).to_contain_text("Invalid Learn file")
    expect(page.locator("#log li")).to_have_count(5)
    page.route("**/demos/run", lambda route: route.fulfill(status=429))
    page.fill("#date", "2028-03-05")
    page.fill("#response", "comí")
    page.locator('[value="apply"]').click()
    expect(page.locator("#feedback")).to_contain_text("No review recorded")
    expect(page.locator("#log li")).to_have_count(5)
    page.close()
    print("Learn passed five operations, early review, leap day, recovery and failure handling")


def check_plan(browser, live):
    page = browser.new_page(viewport={"width": 360, "height": 800}, has_touch=True)
    page.set_default_timeout(5000)
    page.goto(live)
    expect(page.locator("#connection")).to_have_text("Local engine connected")
    page.fill("#search", "plan")
    page.get_by_role("button", name="plan", exact=True).tap()
    expect(page.locator(".play > details")).to_be_visible()
    page.get_by_role("link", name="Open Plan workspace").tap()
    calculate = page.get_by_role("button", name="Calculate plan")
    result = page.locator("#result")
    status = page.get_by_role("status")
    conflicts = page.locator("#conflicts")
    calculate.tap()
    expect(result).to_contain_text("Walk · Ada · 15–25 min")
    expect(conflicts).to_be_empty()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for op, expected in [("intend", "35 min total effort"), ("prepare", "Ready: Map, Pack"),
                         ("sequence", "MapPackWalk"), ("schedule", "Walk · Ada · 25–35 min")]:
        page.select_option("#mode", op)
        calculate.press("Enter")
        expect(result).to_contain_text(expected)
    expect(conflicts).to_contain_text("Walk finishes 5 min late")
    with page.expect_download() as saved:
        page.click("#download")
    record = json.loads(saved.value.path().read_text(encoding="utf-8"))
    assert record["input"]["tasks"]["Walk"]["after"] == ["Pack", "Map"]
    assert record["result"]["conflicts"] == [{"task": "Walk", "late_by": 5}]
    page.set_viewport_size({"width": 1280, "height": 900})
    page.locator("[name=after]").first.fill("Walk")
    expect(page.locator("#download")).to_be_disabled()
    expect(result).to_be_empty()
    calculate.click()
    expect(conflicts).to_contain_text("dependency cycle: Pack, Walk")
    expect(result.locator("li")).to_have_count(1)
    page.locator("[name=after]").first.fill("")
    page.locator("#tasks button").first.click()
    calculate.click()
    expect(status).to_contain_text("missing task Pack")
    page.click("#undo")
    page.click("#add")
    page.locator("[name=task]").last.fill("Pack")
    calculate.click()
    expect(status).to_contain_text("unique name")
    page.locator("[name=task]").last.fill("Return")
    page.locator("[name=after]").last.fill("Walk")
    page.locator("[name=minutes]").last.fill("8")
    page.fill("#people", "Alex")
    page.fill("#start", "40")
    calculate.click()
    expect(status).to_contain_text("Deadline must be")
    page.fill("#deadline", "83")
    calculate.click()
    expect(result).to_contain_text("Return · Alex · 75–83 min")
    expect(conflicts).to_be_empty()
    page.route("**/demos/run", lambda route: route.fulfill(status=429))
    calculate.click()
    expect(status).to_contain_text("Calculation failed")
    expect(page.locator("[name=task]").last).to_have_value("Return")
    expect(page.locator("#download")).to_be_disabled()
    page.close()
    print("Plan passed five operations, edits, conflicts, undo, keyboard, touch and export")


def check_recall(browser, live):
    page = browser.new_page(viewport={"width": 360, "height": 800}, has_touch=True)
    page.goto(live)
    expect(page.locator("#connection")).to_have_text("Local engine connected")
    page.fill("#search", "recall")
    page.get_by_role("button", name="recall", exact=True).tap()
    expect(page.locator(".play > details")).to_be_visible()
    page.get_by_role("link", name="Open Recall workspace").tap()
    search = page.get_by_role("button", name="Search", exact=True)
    output = page.locator("#output")
    status = page.get_by_role("status")
    page.fill("#notes", "a2 | café\n10 | <em>literal</em>\n2 | notes\na1 | studio")
    page.fill("#cue", "sutdio")
    search.tap()
    expect(status).to_have_text("No matching sources.")
    page.check("#fuzzy")
    search.press("Enter")
    expect(output).to_contain_text("a1 · studio")
    page.locator("#before").tap()
    expect(page.locator("#fragment")).to_have_text("notes")
    page.locator("#before").tap()
    expect(page.locator("#fragment")).to_have_text("<em>literal</em>")
    assert page.locator("#reader em").count() == 0
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width": 1280, "height": 900})
    for op, cue, expected in [
        ("recognise", "CAFÉ", "a2 · café"),
        ("retrieve", "10", "10 · <em>literal</em>"),
        ("reconstruct", "a", "studio café"),
        ("recount", "a", "a1: studio"),
    ]:
        page.select_option("#mode", op)
        page.fill("#cue", cue)
        search.click()
        expect(output).to_contain_text(expected)
    output.locator("button").last.click()
    expect(page.locator("#fragment")).to_have_text("café")
    page.fill("#notes", "a | first\na | second")
    search.click()
    expect(status).to_contain_text("Duplicate ID")
    expect(output).to_be_empty()
    page.fill("#notes", "A | test")
    page.route("**/demos/run", lambda route: route.fulfill(status=429))
    search.click()
    expect(status).to_contain_text("Search failed")
    expect(page.locator("#notes")).to_have_value("A | test")
    page.close()
    print("Recall passed operations, typo opt-in, navigation, literal content and failures")



def check_speak(browser, live):
    page = browser.new_page(viewport={"width": 360, "height": 800}, has_touch=True)
    page.goto(live)
    expect(page.locator("#connection")).to_have_text("Local engine connected")
    page.locator("#search").fill("speak")
    page.get_by_role("button", name="speak", exact=True).tap()
    expect(page.locator(".play > details")).to_be_visible()
    page.get_by_role("link", name="Open Speak workspace").tap()
    compose = page.get_by_role("button", name="Compose draft")
    draft = page.locator("#draft")
    page.fill("#audience", "Équipe")
    page.fill("#intent", "Rehearsal")
    page.fill("#points", "Friday\n<update>")
    for op, body in {
        "say": "Rehearsal Friday <update>",
        "ask": "Friday <update> Rehearsal?",
        "answer": "Rehearsal\nFriday <update>",
        "tell": "Rehearsal\n1. Friday\n2. <update>",
        "discuss": "Rehearsal\n- Friday\n- <update>\nWhat would you change?",
    }.items():
        page.select_option("#mode", op)
        compose.press("Enter")
        expect(draft).to_have_value("Équipe,\n" + body)
        expect(draft).to_be_focused()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.fill("#intent", "   ")
    compose.tap()
    expect(page.get_by_role("status")).to_contain_text("non-blank")
    # The shared client checks UTF-8 bytes before fetching a token or posting.
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    page.fill("#intent", "音" * 11000)
    compose.tap()
    expect(page.get_by_role("status")).to_contain_text("32 KiB")
    expect(draft).to_have_value("Équipe,\n" + body)
    assert not any(url.endswith(("/session", "/run")) for url in requests)
    page.fill("#intent", "Updated")
    page.route("**/demos/session", lambda route: route.fulfill(json={}), times=1)
    compose.tap()
    expect(page.get_by_role("status")).to_contain_text("unchanged")
    assert not any(url.endswith("/run") for url in requests)
    expect(draft).to_have_value("Équipe,\n" + body)
    page.route("**/demos/run", lambda route: route.fulfill(status=429))
    compose.tap()
    expect(page.get_by_role("status")).to_contain_text("unchanged")
    expect(draft).to_have_value("Équipe,\n" + body)
    page.set_viewport_size({"width": 1280, "height": 900})
    draft.fill("Revised 🎶")
    page.once("dialog", lambda dialog: dialog.dismiss())
    compose.click()
    expect(draft).to_have_value("Revised 🎶")
    for kind in ("txt", "json"):
        with page.expect_download() as download:
            page.click("#" + kind)
        contents = download.value.path().read_text(encoding="utf-8")
        if kind == "json":
            record = json.loads(contents)
            assert record["source"]["input"]["intent"] == "Rehearsal"
            contents = record["message"]
        assert contents == "Revised 🎶"
    page.close()
    print("Speak passed five operations, touch, keyboard, errors and downloads")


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
                    if page.url.startswith(prefix) and name in ("speak", "recall", "plan", "learn"):
                        expect(page.locator(f'a[href="../apps/{name}/"]')).to_have_count(0)
                    page.get_by_text("Try another", exact=True).click()
                    assert preview(name) != before, name
                    page.get_by_text("Reset demo", exact=True).click()
                    assert preview(name) == before, name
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
            for width, height in [(390, 844), (768, 1024), (1440, 1000)]:
                page.set_viewport_size({"width": width, "height": height})
                page.get_by_role("button", name="Choice · decision workflow").click()
                page.get_by_role("button", name="Run decision workflow").click()
                expect(page.locator(".outcome")).to_have_text("Supplier A")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            check_speak(browser, live)
            check_recall(browser, live)
            check_plan(browser, live)
            check_learn(browser, live)
            check_express_access(browser, live)
            browser.close()
            print("Browser: Pyodide, private runner, Choice, Think, JSON, errors, keyboard and responsive checks passed")
    finally:
        runner.shutdown(); runner.server_close()
        static.shutdown(); static.server_close()
