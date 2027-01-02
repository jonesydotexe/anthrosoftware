"""Compare the generated browser workflow with the canonical Python handler."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools.launch import launch


def parity(page):
    apps = page.locator("#app option").evaluate_all("xs => xs.map(x => x.value)")
    assert len(set(apps)) == len(apps) == 25
    cases = []
    expected = []
    for app in apps:
        peer, idle, waiting = [name for name in apps if name != app][:3]
        for value in (None, "active", "paused", "open"):
            for other in (False, True):
                if value == "active" and other:
                    continue
                before = {idle: "paused", waiting: "open"}
                if value:
                    before[app] = value
                if other:
                    before[peer] = "active"
                for op in ("open", "start", "resume", "switch", "close"):
                    cases.append([before, app, op])
                    try:
                        result = launch(op, {"application_id": app, "lifecycle_action": before})
                        expected.append(result["session_state"])
                    except ValueError:
                        expected.append(None)
    assert page.evaluate("rows => rows.map(row => transition(...row))", cases) == expected
    assert page.evaluate("transition({}, 'unknown', 'start')") is None
    assert page.evaluate("transition({}, 'work', 'unknown')") is None
    print(len(cases), "cases matched,", expected.count(None), "invalid changes rejected")


def exercise(browser, uri, width):
    context = browser.new_context(viewport={"width": width, "height": 800},
                                  has_touch=width < 500, offline=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(uri)
    assert page.locator("#visit").get_attribute("href") is None
    assert page.locator("#navigation").is_hidden()
    if width > 500:
        parity(page)
    app, op = page.locator("#app"), page.locator("#op")
    assert page.locator("#undo").is_disabled()
    assert page.locator('#op option[value="close"]').is_disabled()
    app.focus()
    page.keyboard.press("Tab")
    assert op.evaluate("x => x === document.activeElement")
    page.keyboard.press("Tab")
    page.keyboard.press("Enter")
    assert page.evaluate("state") == {"work": "open"}
    for name, action, expected in (
        ("work", "start", {"work": "active"}),
        ("plan", "open", {"work": "active", "plan": "open"}),
        ("plan", "switch", {"work": "paused", "plan": "active"}),
        ("work", "resume", {"work": "active", "plan": "paused"}),
        ("work", "close", {"plan": "paused"}),
    ):
        before = page.evaluate("state")
        app.select_option(name)
        op.select_option(action)
        assert page.evaluate("state") == before
        assert json.loads(page.locator("#record").text_content().splitlines()[-1])["session_state"] == expected
        button = page.locator("#apply")
        button.tap() if width < 500 else button.click()
        assert page.evaluate("state") == expected
    page.locator("#undo").click()
    assert page.evaluate("state") == {"work": "active", "plan": "paused"}
    page.locator('#sessions button[value="plan"]').click()
    assert app.input_value() == "plan"
    page.locator("#theme").click()
    assert page.locator("#theme").get_attribute("aria-pressed") == "true"
    page.locator("summary").click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.reload()
    assert page.evaluate("state") == {}
    assert not errors, errors
    print(width, "offline browser workflow passed")
    context.close()


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    output = Path(folder) / "launch.html"
    output.write_bytes(subprocess.check_output([sys.executable, str(ROOT / "act/launch/build.py")]))
    browser = pw.chromium.launch(executable_path=sys.argv[1] if len(sys.argv) > 1 else None)
    for size in (1280, 393, 320):
        exercise(browser, output.as_uri(), size)
    browser.close()
