"""Exercise Work and the explicit handoff through the integrated runner."""
from pathlib import Path
import json
import subprocess
import sys
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parents[1]
CASES = [
    ("write", "A", {"append": "B"}, "AB"),
    ("edit", "a a", {"find": "a", "replace": "b"}, "b b"),
    ("calculate", "1 -2 3", {"operator": "sum"}, "2"),
    ("calculate", "1 -2 3", {"operator": "min"}, "-2"),
    ("calculate", "1 -2 3", {"operator": "max"}, "3"),
    ("process", "z\na", {"mode": "sort"}, "a\nz"),
    ("process", "z\na\nz", {"mode": "unique"}, "z\na"),
    ("process", " z \n a ", {"mode": "trim"}, "z\na"),
    ("produce", "text ", {"title": "Note"}, "# Note\n\ntext\n"),
]


def runner(url):
    with urllib.request.urlopen(url + "demos/session") as session:
        token = json.load(session)["token"]
    headers = {"Origin": url.rstrip("/"), "Content-Type": "application/json", "X-Demo-Token": token}
    for op, source, params, expected in CASES:
        for valid in (True, False):
            data = {"app": "work", "operation": op, "input": {
                "document": source, "instructions": params if valid else {}}}
            request = urllib.request.Request(url + "demos/run", json.dumps(data).encode(), headers)
            try:
                with urllib.request.urlopen(request, timeout=10) as response:
                    assert valid and json.load(response)["result"]["revised_document"] == expected
            except urllib.error.HTTPError as error:
                assert not valid and error.code == 400
    print("Work runner checks passed")


def exercise(browser, url, width):
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": width, "height": 820}, has_touch=width < 500)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)

    def field(name):
        return page.locator("#" + name)

    def press(name):
        button = field(name)
        button.tap() if width < 500 else button.click()

    doc = field("document")
    for op, source, params, expected in CASES:
        doc.fill(source)
        field("operation").select_option(op)
        for key, value in params.items():
            if key in ("operator", "mode"):
                field(key).select_option(value)
            else:
                field(key).fill(value)
        press("try")
        expect(field("result")).to_be_visible()
        assert field("output").text_content() == expected
        expect(doc).to_have_value(source)
        field("commit").press("Enter")
        expect(doc).to_have_value(expected)
        press("revert")
        expect(doc).to_have_value(source)

    doc.fill("bad integer")
    field("operation").select_option("calculate")
    press("try")
    expect(field("feedback")).to_contain_text("integers")
    expect(doc).to_have_value("bad integer")
    field("operation").select_option("write")
    field("append").fill(" draft")
    press("try")
    expect(field("result")).to_be_visible()
    field("append").fill(" other")
    expect(field("result")).to_be_hidden()
    doc.fill("Original 🌿")
    field("destination").fill("memo")
    press("send")
    expect(field("review")).to_be_visible()
    expect(field("counts")).to_contain_text("0 live")
    doc.fill("Different")
    expect(field("review")).to_be_hidden()
    press("send")
    expect(field("review")).to_be_visible()
    press("apply")
    expect(field("counts")).to_contain_text("1 live")
    doc.fill("Updated 🌿")
    press("send")
    expect(field("review")).to_be_visible()
    expect(field("before")).to_contain_text("Different")
    expect(field("after")).to_contain_text("Updated 🌿")
    expect(field("apply")).to_be_disabled()
    field("consent").check()
    press("apply")
    page.locator("#items button").first.click()
    expect(field("value")).to_have_value("Updated 🌿")
    doc.fill("Preserve existing edit")
    press("send")
    expect(field("feedback")).to_contain_text("Finish or clear")
    expect(field("value")).to_have_value("Updated 🌿")
    with page.expect_download() as download:
        press("download")
    assert download.value.path().read_bytes() == b"Preserve existing edit"
    press("theme")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    context.close()
    print(width, "Work workflow passed")


if __name__ == "__main__":
    with subprocess.Popen([sys.executable, str(ROOT / "act/store/serve_store.py"), "--work"],
                          stdout=subprocess.PIPE, text=True) as process:
        try:
            address = process.stdout.readline().strip()
            runner(address)
            if "--runner-only" not in sys.argv:
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    chromium = pw.chromium.launch()
                    for size in (1280, 393, 320):
                        exercise(chromium, address, size)
                    chromium.close()
        finally:
            process.terminate()
