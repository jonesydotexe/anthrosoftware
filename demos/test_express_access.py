"""Keyboard recovery during a real Chromium offline transition, using synthetic input."""
from playwright.sync_api import expect


def check_express_access(browser, live):
    cases = [
        ("recall", ".primary", "#cue", "studio", "matched"),
        ("speak", ".primary", "#intent", "Play Friday", "Draft ready"),
        ("plan", ".primary", "#deadline", "30", "All tasks fit"),
        ("learn", '[value="apply"]', "#response", "comí", "Recorded."),
    ]
    for name, action, field, sample, success in cases:
        page = browser.new_page(viewport={"width": 320, "height": 720}, has_touch=True,
                                reduced_motion="reduce", forced_colors="active")
        try:
            page.goto(live + "../apps/" + name + "/")
            page.keyboard.press("Tab")
            expect(page.locator("header a")).to_be_focused()
            if name == "speak":
                page.fill("#audience", "Team")
            page.fill(field, sample)
            submit = page.locator(action)
            status = page.get_by_role("status")
            submit.focus()
            page.context.set_offline(True)
            page.keyboard.press("Enter")
            expect(status).to_contain_text("local runner")
            expect(submit).to_be_focused()
            expect(page.locator(field)).to_have_value(sample)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
            if name == "learn":
                expect(page.locator("#log")).to_be_empty()
            page.context.set_offline(False)
            page.keyboard.press("Enter")
            expect(status).to_contain_text(success)
            if name == "learn":
                expect(page.locator("#log li")).to_have_count(1)
            page.set_viewport_size({"width": 844, "height": 390})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
        finally:
            page.close()
    print("Express keyboard retry, retained input, forced colours and reflow passed")
