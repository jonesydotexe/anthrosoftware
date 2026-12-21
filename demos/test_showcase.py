"""Exercise the automatic tour without driving the examples manually."""
import json
from playwright.sync_api import expect


def check_showcase(page):
    names = page.locator(".apps button").all_text_contents()
    assert len(set(names)) == 25
    page.locator("#showcase").click()
    tour = page.locator(".tour")
    phase = tour.locator(".tour-phase")
    jump = tour.get_by_label("Jump to prototype")
    speed = tour.get_by_label("Playback speed")

    def click(label):
        tour.get_by_role("button", name=label, exact=True).click()

    click("Pause")
    expect(phase).to_contain_text("original result", timeout=30000)
    assert page.url.endswith("#showcase")
    click("Next")
    expect(jump).to_have_value("1")
    click("Previous")
    expect(jump).to_have_value("0")
    speed.select_option("4")
    expect(phase).to_contain_text("original result", timeout=30000)
    click("Resume")
    for i, name in enumerate(names):
        expect(jump).to_have_value(str(i), timeout=15000)
        expect(phase).to_contain_text("compare the two results", timeout=15000)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
        assert tour.locator(".revised").count(), name
        outputs = tour.locator(".display")
        assert outputs.nth(0).inner_html() != outputs.nth(1).inner_html(), name
        record = json.loads(tour.locator(".tour-trace pre").text_content())
        assert record["name"] == name and record["action"] in phase.inner_text()
        before, after = record["runs"]
        assert before["values"] != after["values"]
        for run in [before, after]:
            assert any(c["app"] == name and c["input"] and c["result"] for c in run["calls"])
        assert before["calls"][-1]["result"] != after["calls"][-1]["result"], name
    expect(phase).to_have_text("End of tour · 25 of 25 compared")
    with page.expect_download() as download:
        click("Save tour results")
    report = json.loads(download.value.path().read_text("utf8"))
    assert [r["name"] for r in report] == names
    assert sum(len(r["runs"]) for r in report) == 50
    click("Restart tour")
    expect(jump).to_have_value("0")
    jump.select_option("1")
    expect(phase).to_contain_text("compare the two results", timeout=15000)
    tour.locator(".tour-trace summary").click()
    expect(tour.get_by_role("button", name="Resume")).to_be_visible()
    click("Try in Playground")
    expect(page.locator(".headline")).to_have_text("Train leads")
    assert page.url.endswith("#weigh")
    print("Showcase passed: 25 automatic comparisons, 50 runs, playback, export and takeover", flush=True)
    return report
