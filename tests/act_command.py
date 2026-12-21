"""Command route, review and browser acceptance against the private runner."""
import json
from pathlib import Path
import subprocess
import sys
import urllib.error
import urllib.request
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from act.command import serve


def draft(mode, args, name="work", op="calculate"):
    return {"mode": mode, "tool": name, "target": op, "json": json.dumps(args)}


def approve(review):
    return {"ticket": review["ticket"], "review": review["review"], "consent": True}


def boundaries(url):
    with urllib.request.urlopen(url+"demos/session") as session:
        token = json.load(session)["token"]
    with urllib.request.urlopen(url+"routes") as response:
        routes = json.load(response)
    assert set(routes) == {"work", "compare", "assess"}
    assert all(len(group) == 5 for group in routes.values())

    def post(action, data, status=200, app="command"):
        headers = {"Origin": url[:-1], "X-Demo-Token": token, "Content-Type": "application/json"}
        body = json.dumps({"app": app, "operation": action, "input": data}).encode()
        try:
            with urllib.request.urlopen(urllib.request.Request(url+"demos/run", body, headers), timeout=10) as r:
                assert r.status == status
                return json.load(r)["result"]
        except urllib.error.HTTPError as error:
            assert error.code == status, (action, error.read())

    def run(data):
        proposal = post("direct", data)
        assert "output" not in proposal
        return json.loads(post(data["mode"], approve(proposal))["output"])["result"]

    for tool, ops in routes.items():
        for op, row in ops.items():
            route = post("direct", draft("direct", {}, tool, op))
            assert route["details"]["route"] == [tool, op] and "ticket" not in route
            expected = subprocess.check_output([sys.executable, str(ROOT / "anthro"), tool, op],
                                               input=json.dumps(row).encode()+b"\n")
            assert run(draft("execute", row, tool, op)) == json.loads(expected)
    row = routes["work"]["calculate"]
    data = draft("execute", row)
    post("execute", data, 400)
    post("calculate", row, 400, app="work")
    post("direct", draft("direct", {}, "store", "delete"), 400)
    post("direct", draft("direct", {}, "work", "score"), 400)
    post("direct", dict(data, json='{"document":"a","document":"b"}'), 400)
    post("direct", draft("execute", {"other": 1}), 400)
    post("direct", draft("automate", [row]*101), 400)
    post("direct", draft("control", {"paused": 1}), 400)
    post("direct", draft("stop", {}), 400)
    post("direct", draft("direct", row), 400)
    ticket = approve(post("direct", data))
    post("execute", dict(ticket, consent=False), 400)
    post("execute", dict(ticket, review=ticket["review"]+" "), 400)
    post("execute", ticket, 400)
    ticket = approve(post("direct", data))
    post("automate", ticket, 400)
    ticket = approve(post("direct", data))
    post("execute", ticket)
    post("execute", ticket, 400)
    bad = draft("automate", [row, {}])
    post("automate", approve(post("direct", bad)), 400)
    assert len(run(draft("automate", [row]*100))) == 100
    assert run(draft("control", {"paused": False})) == {"queue": "ready"}
    assert run(draft("stop", [row])) == {"pending": [], "cancelled": 1}
    with patch.object(serve, "invoke", wraps=serve.invoke) as spy:
        with patch.object(serve, "monotonic", return_value=1):
            approved = approve(serve.dispatch("command", "direct", data))
        assert spy.call_count == 1 and spy.call_args.args[:2] == ("command", "direct")
        with patch.object(serve, "monotonic", return_value=122):
            try:
                serve.dispatch("command", "execute", approved)
            except ValueError:
                pass
            else:
                raise AssertionError("expired approval")
        assert spy.call_count == 1
    print("15 routes, 100-row batch, simulations, expiry and rejection checks passed")


def browser_test(browser, url, width):
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": width, "height": 850}, has_touch=width < 500)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    field = lambda name: page.locator("#" + name)

    def click(name):
        button = field(name)
        button.tap() if width < 500 else button.click()

    def preview():
        click("preview")
        expect(field("review")).to_be_visible()
        expect(field("run")).to_be_disabled()

    def run():
        preview()
        field("consent").check()
        field("run").press("Enter")
        expect(field("result")).to_be_visible()
        return json.loads(field("output").text_content())["result"]

    expect(field("preview")).to_be_enabled()
    preview()
    field("consent").check()
    field("args").fill('{"document":"4 5","instructions":{"operator":"sum"}}')
    expect(field("review")).to_be_hidden()
    assert run()["revised_document"] == "9"
    with page.expect_download() as result:
        click("download")
    assert json.loads(result.value.path().read_bytes())["result"]["revised_document"] == "9"
    field("mode").select_option("direct")
    preview()
    expect(field("approval")).to_be_hidden()
    click("cancel")
    field("mode").select_option("automate")
    assert len(run()) == 2
    field("mode").select_option("control")
    assert run()["queue"] == "paused"
    expect(field("kind")).to_contain_text("Simulated")
    field("mode").select_option("stop")
    assert run()["cancelled"] == 1
    field("mode").select_option("execute")
    expect(field("args")).to_have_value('{"document":"4 5","instructions":{"operator":"sum"}}')
    preview()
    field("consent").check()
    field("tool").select_option("assess")
    expect(field("review")).to_be_hidden()
    assert "findings" in run()
    field("tool").select_option("compare")
    assert "matches" in run()
    field("args").fill("{")
    click("preview")
    expect(field("status")).to_contain_text("Check JSON")
    expect(field("result")).to_be_hidden()
    click("theme")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    context.close()
    print(width, "Command browser passed")


if __name__ == "__main__":
    with subprocess.Popen([sys.executable, str(ROOT/"act/command/serve.py")],
                          stdout=subprocess.PIPE, text=True) as process:
        try:
            address = process.stdout.readline().strip()
            boundaries(address)
            if "--runner-only" not in sys.argv:
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    chromium = pw.chromium.launch()
                    for size in (1280, 393, 320):
                        browser_test(chromium, address, size)
                    chromium.close()
        finally:
            process.terminate()
