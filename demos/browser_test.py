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
            page.get_by_role("button", name="decide", exact=True).click()
            page.get_by_role("button", name="Guide a supplier decision").click()
            calculate = page.get_by_role("button", name="Run decision workflow")
            choice = page.get_by_label("Your decision")
            reason = page.get_by_label("Rationale", exact=True)
            send = page.get_by_role("button", name="Send decision to Review")
            calls = []
            page.on("request", lambda r: calls.append(r.post_data_json) if r.url.endswith("/run") else None)

            def decide(target, expected):
                choice.select_option(target)
                reason.fill("  Human preference  ")
                send.click()
                expect(page.locator(".outcome")).to_have_text(expected)
                assert calls[-1]["app"] == "review"
                assert calls[-1]["input"]["decision"] == {
                    "status": "deferred" if target == "defer" else "selected",
                    "option": None if target == "defer" else target,
                    "rationale": "Human preference"}

            calculate.click()
            expect(choice).to_have_value("")
            send.click()
            expect(reason).to_be_enabled()
            choice.select_option("B")
            reason.fill("   ")
            send.click()
            expect(reason).to_be_focused()
            assert not any(c["app"] in ("decide", "review") for c in calls)
            decide("B", "Supplier B")
            assert calls[-1]["input"]["outcome"] == {}
            expect(page.locator(".step")).to_have_count(5)
            page.get_by_label("Reported actual supplier").select_option("A")
            expect(page.locator(".outcome")).to_have_count(0)
            decide("defer", "Deferred")
            expect(page.locator(".step").last).to_contain_text("reopen")
            page.get_by_label("A days", exact=True).fill("6")
            expect(choice).to_have_count(0)
            calculate.click()
            expect(choice.locator("option")).to_have_count(3)
            expect(choice.locator('[value="A"]')).to_have_count(0)
            decide("B", "Supplier B")
            assert "A" in calls[-2]["input"]["constraints"]
            page.get_by_label("B days", exact=True).fill("6")
            calculate.click()
            expect(choice.locator("option")).to_have_count(2)
            decide("defer", "Deferred")
            page.get_by_role("button", name="Reset scenario").click()
            page.get_by_label("A days", exact=True).fill("")
            calculate.click()
            decide("B", "Supplier B")
            assert calls[-2]["input"]["constraints"] == {"A": ["unknown"]}
            page.get_by_role("button", name="compare", exact=True).click()
            before = page.get_by_label("Before records")
            after = page.get_by_label("After records")
            compare = page.get_by_role("button", name="Compare records")
            results = page.locator("#panel [role=status]")
            compare.click()
            for finding in ('Added · "C"', 'Removed · "B"', '"days" · 5 → 4'):
                expect(results).to_contain_text(finding)
            page.get_by_label("Match key").fill("sku")
            expect(results).to_be_empty()
            snapshot = '[{"sku":"1","x":null},{"sku":1}]'
            before.fill(snapshot)
            after.fill('[{"sku":1},{"sku":"1"}]')
            compare.click()
            expect(results).to_contain_text('"x" · null → absent')
            expect(before).to_have_value(snapshot)
            for invalid, message in [
                ('[{"sku":1},{"sku":1}]', "After has duplicate ID 1 in rows 1 and 2"),
                ('[{"sku":1,"sku":2}]', "duplicate field"),
                ('[{"sku":9007199254740993}]', "safe integer"),
                ('[{}]', "After row 1 needs"),
                ('[', "valid JSON"),
            ]:
                after.fill(invalid)
                compare.click()
                expect(results).to_contain_text(message)
                expect(after).to_have_value(invalid)
            after.fill('[{"sku":1},{"x":null,"sku":"1"}]')
            compare.click()
            expect(results).to_contain_text("No differences")
            page.get_by_role("button", name="review", exact=True).click()
            restore = page.get_by_role("button", name="Use latest Choice decision")
            restore.click()
            source = page.get_by_label("Prior decision JSON")
            original = source.input_value()
            assert '"option": "B"' in original
            action = page.get_by_label("Observed action")
            observed = page.get_by_label("Observed option ID")
            goal = page.get_by_label("Goal result")
            inspect = page.get_by_role("button", name="Review outcome")
            findings = page.locator("#panel [role=status]")
            inspect.click()
            expect(findings).to_contain_text("gather evidence")
            expect(findings).to_contain_text("actual option is unknown")
            expect(findings).to_contain_text("goal result is unknown")
            action.select_option("used")
            expect(findings).to_be_empty()
            inspect.click()
            expect(findings).to_contain_text("Enter the observed option ID")
            observed.fill("A")
            goal.select_option("missed")
            inspect.click()
            expect(findings).to_contain_text("reopen")
            expect(findings).to_contain_text("differs from the selected option")
            expect(findings).to_contain_text("goal was missed")
            expect(source).to_have_value(original)
            source.fill("{")
            inspect.click()
            expect(findings).to_contain_text("valid JSON")
            source.fill('{"status":"deferred","option":null,"rationale":"Waiting"}')
            goal.select_option("met")
            inspect.click()
            expect(findings).to_contain_text("while the decision was deferred")
            action.select_option("none")
            inspect.click()
            expect(findings).to_contain_text("remain deferred")
            assert calls[-1]["input"]["outcome"] == {"option": None, "goal_met": True}
            restore.click()
            expect(source).to_have_value(original)
            expect(action).to_have_value("unknown")
            expect(goal).to_have_value("unknown")
            expect(findings).to_be_empty()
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
            page.get_by_role("button", name="assess", exact=True).click()
            readings = page.get_by_label("Readings", exact=True)
            page.get_by_label("Maximum", exact=True).fill("10")
            check = page.get_by_role("button", name="Check readings")
            report = page.locator("#panel [role=status]")
            for width, values, expected in [
                (390, "10, ?, 11", "fail ·"),
                (768, "10, ?", "unknown ·"),
                (1440, "-1, 10", "pass ·"),
                (390, "?", "Mean unavailable"),
                (390, "1,,3", "Use whole numbers"),
                (390, "9007199254740992", "Use whole numbers"),
            ]:
                page.set_viewport_size({"width": width, "height": 900})
                readings.fill(values)
                expect(report).to_be_empty()
                check.press("Enter")
                expect(report).to_contain_text(expected)
                if values == "10, ?, 11":
                    expect(report).to_contain_text("Outside limits by position (from 1) — 3")
                    expect(report).to_contain_text("Missing by position (from 1) — 2")
                    expect(report).to_contain_text("Mean 10.5")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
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
                decide("A", "Supplier A")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            browser.close()
            print("Browser: static navigation, 25 entries, real Choice outcomes, Think JSON, reset/errors, keyboard and responsive viewports passed")
    finally:
        runner.shutdown(); runner.server_close()
        static.shutdown(); static.server_close()
