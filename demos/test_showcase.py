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


def check_journey_showcase(page):
    names = set(page.locator(".apps button").all_text_contents())
    page.locator("#showcase").click()
    page.get_by_role("link", name="5 journeys").click()
    tour = page.locator(".tour")
    jump = tour.get_by_label("Jump to journey")
    phase = tour.locator(".tour-phase")
    tour.get_by_text("Pause", exact=True).click()
    jump.select_option("4")
    expect(phase).to_contain_text("Clue = left")
    jump.select_option("0")
    tour.get_by_label("Playback speed").select_option("4")
    expect(phase).to_contain_text("Generate island")
    tour.get_by_text("Resume", exact=True).click()
    expect(phase).to_have_text("End of tour · 5 of 5 completed", timeout=160000)
    with page.expect_download() as download:
        tour.get_by_text("Save tour results").click()
    reports = json.loads(download.value.path().read_text("utf8"))
    assert [r["journey"] for r in reports] == ["expedition", "supply", "dispatch", "signal", "apprentice"]
    assert [len(r["actions"]) for r in reports] == [12, 4, 4, 4, 5]
    assert {c["app"] for r in reports for c in r["calls"]} == names and len(names) == 25
    check_comparisons(page, reports)
    for report in reports:
        action, = [a for a in report["actions"] if "choice" in a]
        assert action["choice"]["source"] == "auto"
        assert action["inputs"][0]["value"] == action["choice"]["fallback"]
        assert len(report["actions"]) == len(report["steps"])
        assert all(c["input"] and c["result"] for c in report["calls"])
    trip, supply, desk, radio, lesson = [r["calls"] for r in reports]
    journal = json.loads(trip[-1]["result"]["receipt"]["value"])
    assert journal["elapsed"] == 48 and not journal["outcome"]["goal_met"]
    assert supply[-1]["input"]["options"] == supply[-2]["result"]["ranking"]
    assert supply[-1]["result"]["decision"]["option"] == "Cutter"
    assert desk[-1]["input"]["document"] == "\n".join(
        row["revised_document"] for row in desk[-2]["result"]["result"])
    assert radio[-2]["result"]["citations"] == ["Grove"]
    assert radio[-1]["result"]["conclusions"]["established"]
    assert lesson[-2]["result"]["feedback"]["correct"]
    assert lesson[-2]["result"]["next_review"]["due"] in lesson[-1]["result"]["message"]
    tour.get_by_text("Restart tour").click()
    expect(jump).to_have_value("0")
    expect(tour.get_by_text("Save tour results")).to_be_disabled()
    overrides = check_viewer_choices(page)
    for original, changed in zip(reports, overrides, strict=True):
        for a, b in [(original, changed), (changed, original)]:
            # The hypothetical path must match the independently played path.
            other = b["whatIf"]["actual"]
            replay, = [alt for alt in a["whatIf"]["alternatives"] if alt["value"] == other["value"]]
            assert all(replay[k] == v for k, v in other.items())
            assert replay["calls"] == b["calls"][-len(replay["calls"]):]
            assert replay["steps"] == b["steps"][-len(replay["steps"]):]
    paths = check_path_playback(page, overrides)
    tour.get_by_text("Try in Journey").click()
    expect(page.locator(".coverage")).to_have_text("25 / 25 prototypes run")
    page.locator("#playground").click()
    page.locator(".apps").first.wait_for()
    print("Journey Showcase passed all 29 actions across 25 prototypes", flush=True)
    return reports, overrides, paths


def check_viewer_choices(page):
    """Change one decision per story, then let the same player finish the tour."""
    tour = page.locator(".tour")
    prompt = tour.get_by_role("region", name="What would you do?")
    for i, value in enumerate(["Keep pace", "All available", "plan", "Blue", "stern"]):
        expect(prompt).to_be_visible(timeout=45000)
        expect(tour.locator(".tour-phase")).to_contain_text("What would you do?")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if i == 0:
            tour.get_by_text("Pause", exact=True).click()
            expect(prompt.get_by_role("timer")).to_have_text("Paused")
            page.wait_for_timeout(3200)  # Longer than the entire 4× window.
            expect(prompt).to_be_visible()
            tour.get_by_text("Resume", exact=True).click()
        prompt.get_by_role("button", name=value).click()
        expect(prompt).to_be_hidden()
        comparison = tour.locator(".tour-story > .what-if")
        expect(comparison).to_be_visible(timeout=35000)
        expect(comparison.locator(".actual")).to_contain_text("Your choice")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(tour.locator(".tour-phase")).to_have_text("End of tour · 5 of 5 completed", timeout=15000)
    with page.expect_download() as download:
        tour.get_by_text("Save tour results").click()
    reports = json.loads(download.value.path().read_text("utf8"))
    assert len(reports) == 5
    check_comparisons(page, reports)
    for report in reports:
        action, = [a for a in report["actions"] if "choice" in a]
        assert action["choice"]["source"] == "viewer"
        assert action["inputs"][0]["value"] != action["choice"]["fallback"]
    trip, supply, desk, radio, lesson = [r["calls"] for r in reports]
    journal = json.loads(trip[-1]["result"]["receipt"]["value"])
    assert journal["elapsed"] == 40 and journal["outcome"]["goal_met"]
    assert supply[-1]["result"]["decision"]["option"] == "Barge"
    assert desk[0]["result"]["session_state"]["plan"] == "active"
    assert "Update · plan" in desk[-1]["result"]["revised_document"]
    assert not radio[-2]["result"]["citations"]
    assert not radio[-1]["result"]["conclusions"]["established"]
    assert not lesson[-2]["result"]["feedback"]["correct"]
    assert "Practise again." in lesson[-1]["result"]["message"]
    print("Five viewer choices passed, including downstream outcomes and paused countdown", flush=True)
    return reports


def check_comparisons(page, reports):
    recap = page.locator(".tour-recap")
    recap.locator("summary").click()
    panels = recap.locator(".what-if")
    expect(panels).to_have_count(5)
    options = [{"10", "18"}, {"None", "Cutter", "Barge"}, {"plan", "explore", "store"},
               {"Blue", "Gold"}, {"port", "stern", "starboard"}]
    for i, report in enumerate(reports):
        comparison = report["whatIf"]
        picked, = [a for a in report["actions"] if "choice" in a]
        actual = comparison["actual"]
        assert actual["value"] == picked["inputs"][0]["value"]
        assert comparison["source"] == picked["choice"]["source"]
        cards = [actual, *comparison["alternatives"]]
        assert len(cards) == len(options[i]) and {c["value"] for c in cards} == options[i]
        for j, card in enumerate(cards):
            view = panels.nth(i).locator(".what-if-grid > div").nth(j)
            expect(view.locator("small")).to_contain_text(card["label"])
            expect(view.locator("strong")).to_have_text(card["headline"])
            expect(view.locator("span")).to_have_text(card["detail"])
            if j:
                assert card["actions"][0]["inputs"][0]["value"] == card["value"]
                assert [c["app"] for c in card["calls"]] == [
                    "inhabit portray portray assess review store store", "decide",
                    "launch arrange command work", "relate verify infer", "learn speak"][i].split()
                assert all(c["result"] for c in card["calls"])
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    recap.locator("summary").click()


def check_path_playback(page, reports):
    """A path must execute only the selected suffix, even from the recap."""
    tour = page.locator(".tour")
    recap = tour.locator(".tour-recap")
    page.evaluate("""() => {
        window.originalRun = run;
        window.pathCalls = [];
        run = (app,operation,input) => {
            pathCalls.push({app,operation,input});
            return originalRun(app,operation,input);
        };
    }""")
    try:
        for i, report in enumerate(reports):
            recap.locator("summary").click()
            option = report["whatIf"]["alternatives"][0]
            panel = recap.locator(".what-if").nth(i)
            button = panel.get_by_role("button", name="Try another path · "+option["label"], exact=True)
            page.evaluate("pathCalls.length = 0")
            button.click()
            expect(tour.get_by_label("Jump to journey")).to_have_value(str(i))
            expect(tour.locator(".tour-decision")).to_be_hidden()
            actual = tour.locator(".tour-story > .what-if .actual")
            expect(actual.locator("small")).to_have_text("Your choice · "+option["label"], timeout=30000)
            expect(actual.locator("strong")).to_have_text(option["headline"])
            expect(actual.locator("span")).to_have_text(option["detail"])
            assert page.evaluate("pathCalls") == [
                {k: c[k] for k in ("app", "operation", "input")} for c in option["calls"]]
            expect(recap).to_be_visible(timeout=10000)
        with page.expect_download() as download:
            tour.get_by_text("Save tour results").click()
        changed = json.loads(download.value.path().read_text("utf8"))
        for old, new in zip(reports, changed, strict=True):
            alternative = old["whatIf"]["alternatives"][0]
            for key in ("calls", "steps"):
                suffix = alternative[key]
                assert new[key] == old[key][:-len(suffix)] + suffix
            assert new["whatIf"]["source"] == "viewer"
            assert new["whatIf"]["actual"]["value"] == alternative["value"]
            assert old["whatIf"]["actual"]["value"] in [a["value"] for a in new["whatIf"]["alternatives"]]
        print("All five alternate paths ran only the selected actions from the decision", flush=True)
        return changed
    finally:
        page.evaluate("run = originalRun; delete window.originalRun; delete window.pathCalls")
