"""Run the private Store workflow against the real loopback CLI."""
from pathlib import Path
import json
import subprocess
import sys
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def boundary(url):
    def post(app, expected, token):
        record = {"collection": {}, "object_id": "a", "storage_request": {"value": "text"}}
        operation = "save"
        if app == "work":
            operation = "write"
            record = {"document": "A", "instructions": {"append": "B"}}
        body = json.dumps({"app": app, "operation": operation, "input": record}).encode()
        request = urllib.request.Request(url + "demos/run", body, headers={
            "Origin": url.rstrip("/"), "Content-Type": "application/json", "X-Demo-Token": token})
        try:
            response = urllib.request.urlopen(request, timeout=10)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            assert response.status == expected
            if expected == 200:
                assert json.load(response)["result"]["object_state"]["items"] == {"a": "text"}

    with urllib.request.urlopen(url + "demos/session", timeout=5) as session:
        token = json.load(session)["token"]
    post("store", 403, "wrong")
    post("store", 200, token)
    post("work", 400, token)
    print("Runner checks passed")


def test_ui(browser, url, width):
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": width, "height": 800}, has_touch=width < 500)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    target = lambda name: page.locator("#" + name)

    def click(name):
        button = target(name)
        button.tap() if width < 500 else button.click()

    def preview(action, key="a", value=""):
        target("action").select_option(action)
        target("key").fill(key)
        if action == "save":
            target("value").fill(value)
        if action == "copy":
            target("to").fill(value)
        click("preview")
        expect(target("review")).to_be_visible()

    def apply():
        expect(target("apply")).to_be_disabled()
        target("consent").check()
        click("apply")
        expect(target("review")).to_be_hidden()

    def snapshot():
        with page.expect_download() as pending:
            click("export")
        return pending.value.path().read_bytes()

    def restore(data):
        target("file").set_input_files({"name": "sample.json", "mimeType": "application/json",
                                        "buffer": data})

    original = "<script>throw 1</script> 🌲"
    preview("save", value=original)
    expect(target("counts")).to_contain_text("0 live")
    target("apply").press("Enter")
    expect(target("counts")).to_contain_text("1 live")
    preview("save", value="replacement")
    expect(target("before")).to_contain_text(original)
    expect(target("after")).to_contain_text("replacement")
    target("consent").check()
    target("value").fill("stale")
    expect(target("review")).to_be_hidden()
    preview("save", value="replacement")
    expect(target("apply")).to_be_disabled()
    click("cancel")
    page.locator("#items button").first.click()
    expect(target("value")).to_have_value(original)
    preview("save", value="updated")
    apply()
    preview("copy", value="b")
    click("apply")
    preview("archive")
    apply()
    expect(target("counts")).to_contain_text("1 archived")
    backup = snapshot()
    assert json.loads(backup)["collection"] == {"items": {"b": "updated"}, "archive": {"a": "updated"}}
    preview("delete", "b")
    apply()
    deleted = snapshot()
    for bad in [backup[:-2], backup.replace(b"updated", b"altered"), b"x" * 13000]:
        restore(bad)
        expect(target("status")).to_contain_text("napshot")
        expect(target("review")).to_be_hidden()
        assert snapshot() == deleted
    restore(backup)
    expect(target("review")).to_be_visible()
    click("cancel")
    assert snapshot() == deleted
    restore(backup)
    expect(target("review")).to_be_visible()
    apply()
    assert snapshot() == backup
    click("undo")
    apply()
    assert snapshot() == deleted
    page.reload()
    expect(target("counts")).to_contain_text("0 live")
    restore(backup)
    expect(target("review")).to_be_visible()
    apply()
    assert snapshot() == backup
    click("theme")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # Delay an actual response until a newer edit invalidates its preview.
    page.evaluate("""() => {
      const send = window.fetch;
      window.fetch = async (...args) => {
        const response = await send(...args);
        if (args[0] === '/demos/run') {
          await new Promise(resolve => {
            window.release = resolve;
            document.body.dataset.waiting = 'yes';
          });
          const result = await response.json();
          return {ok:response.ok, json:async () => {
            requestAnimationFrame(() => document.body.dataset.finished = 'yes');
            return result;
          }};
        }
        return response;
      };
    }""")
    target("key").fill("c")
    click("preview")
    page.locator('body[data-waiting="yes"]').wait_for()
    target("key").fill("d")
    page.evaluate("window.release()")
    page.locator('body[data-finished="yes"]').wait_for()
    expect(target("review")).to_be_hidden()
    assert snapshot() == backup
    assert not errors, errors
    context.close()
    print(width, "Store recovery passed")


if __name__ == "__main__":
    with subprocess.Popen([sys.executable, str(ROOT / "act/store/serve_store.py")],
                          stdout=subprocess.PIPE, text=True) as runner:
        try:
            address = runner.stdout.readline().strip()
            boundary(address)
            if "--runner-only" not in sys.argv:
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    chromium = pw.chromium.launch()
                    for size in (1280, 393, 320):
                        test_ui(chromium, address, size)
                    chromium.close()
        finally:
            runner.terminate()
