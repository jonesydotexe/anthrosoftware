"""Arrange-only runner checks and Chromium interaction tests."""
import json
from pathlib import Path
import subprocess
import sys
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def request_tests(url):
    with urllib.request.urlopen(url + "demos/session") as response:
        token = json.load(response)["token"]
    headers = {"Origin": url[:-1], "Content-Type": "application/json", "X-Demo-Token": token}
    surfaces = {"b": [2, 0, 2, 2], "a": [0, 0, 2, 2]}

    def check(app, op, row, expected):
        body = json.dumps({"app": app, "operation": op, "input": row}).encode()
        try:
            with urllib.request.urlopen(urllib.request.Request(url+"demos/run", body, headers), timeout=10) as r:
                assert expected is not None and json.load(r)["result"] == expected
        except urllib.error.HTTPError as error:
            assert error.code == 400 and expected is None

    normal = [[2, 2], [2, 2]]
    for op, good, bad, positions, sizes in [
        ("move", {"offset": [1, 1]}, {"offset": [-1, 0]}, [[1, 1], [3, 1]], normal),
        ("resize", {"size": [3, 1]}, {"size": [0, 1]}, [[0, 0], [2, 0]], [[3, 1]]*2),
        ("align", {"edge": "bottom"}, {"edge": "middle"}, [[0, 3], [2, 3]], normal),
        ("group", {"gap": 1}, {"gap": 2}, [[0, 0], [3, 0]], normal),
        ("tile", {"columns": 2}, {"columns": 3}, [[0, 0], [2, 0]], [[2, 5], [3, 5]]),
    ]:
        expected = {"positions": dict(zip("ab", positions)), "sizes": dict(zip("ab", sizes))}
        for rules, result in [(good, expected), (bad, None)]:
            check("arrange", op, {"bounds": [5, 5], "surfaces": surfaces, "layout_rules": rules}, result)
    check("work", "write", {"document": "", "instructions": {"append": "x"}}, None)
    print("Five valid and five invalid layouts passed. Work dispatch refused.")


def exercise(browser, url, width):
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": width, "height": 850}, has_touch=width < 500)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    by_id = lambda name: page.locator("#" + name)

    def click(name):
        button = by_id(name)
        button.tap() if width < 500 else button.click()

    def preview(action, **fields):
        by_id("action").select_option(action)
        for key, value in fields.items():
            if key == "edge":
                by_id(key).select_option(value)
            else:
                by_id(key).fill(str(value))
        click("preview")
        expect(by_id("apply")).to_be_enabled()

    def export():
        with page.expect_download() as result:
            click("export")
        return json.loads(result.value.path().read_bytes())["surfaces"]

    initial = export()
    click("none")
    click("preview")
    expect(by_id("status")).to_contain_text("at least one")
    by_id("Log").check()
    preview("move", dx=10, dy=-10)
    assert export() == initial
    by_id("apply").press("Enter")
    moved = export()
    assert moved == {**initial, "Log": [60, 60, 190, 160]}
    click("undo")
    assert export() == initial
    click("redo")
    assert export() == moved
    by_id("dx").fill("-61")
    click("preview")
    expect(by_id("status")).to_contain_text("rejected")
    expect(by_id("apply")).to_be_disabled()
    assert export() == moved
    preview("resize", width=160, height=140)
    by_id("width").fill("155")
    expect(by_id("apply")).to_be_disabled()
    preview("resize", width=160)
    click("apply")
    preview("align", edge="right")
    expect(by_id("Log-info")).to_contain_text("800, 60")
    page.keyboard.press("Escape")
    assert export()["Log"] == [60, 60, 160, 140]
    click("all")
    preview("group", gap=10)
    expect(by_id("Map-info")).to_contain_text("190, 20")
    click("apply")
    preview("tile", columns=2)
    click("apply")
    assert export()["Plan"] == [480, 300, 480, 300]
    click("undo")
    preview("align", edge="left")
    click("apply")
    expect(by_id("redo")).to_be_disabled()
    assert all(row[0] == 0 for row in export().values())
    click("theme")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if width == 1280:
        page.reload()
        board = by_id("board")
        board.scroll_into_view_if_needed()
        for part, expected in [("frame", "0, 0 / 190 × 160"), ("handle", "0, 0 / 960 × 600")]:
            box = page.locator('g[data-name="Log"] .' + part).bounding_box()
            canvas = board.bounding_box()
            page.mouse.move(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
            page.mouse.down()
            if part == "frame":
                page.mouse.move(1, 1, steps=4)
            else:
                page.mouse.move(canvas["x"]+canvas["width"]+40,
                                canvas["y"]+canvas["height"]+40, steps=4)
            page.mouse.up()
            expect(by_id("apply")).to_be_enabled()
            expect(by_id("Log-info")).to_have_text(expected)
            click("apply")
        assert export()["Log"] == [0, 0, 960, 600]
    assert not errors, errors
    context.close()
    print(width, "Arrange acceptance passed")


if __name__ == "__main__":
    with subprocess.Popen([sys.executable, str(ROOT / "act/arrange/serve.py")],
                          stdout=subprocess.PIPE, text=True) as process:
        try:
            address = process.stdout.readline().strip()
            request_tests(address)
            if "--runner-only" not in sys.argv:
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    browser = pw.chromium.launch()
                    for size in (1280, 393, 320):
                        exercise(browser, address, size)
                    browser.close()
        finally:
            process.terminate()
