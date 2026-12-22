"""Exercise all four additional journeys after The Expedition on both runtimes."""
import json
from playwright.sync_api import expect


def check_missions(page):
    names = page.locator(".apps button").all_text_contents()
    assert len(set(names)) == 25
    page.locator("#journey").click()
    form = page.locator(".journey-form")
    reports = {}
    seen = set()

    def trace():
        return json.loads(page.locator("#handoffs pre").text_content())

    def visit(key):
        page.locator(f'.journey-menu a[href="#{key}"]').click()
        expect(page.locator(".journey-menu a[aria-current]")).to_have_attribute("href", "#"+key)

    def act(label, following):
        form.get_by_role("button", name=label, exact=True).click()
        expect(form.locator("h3")).to_have_text(following, timeout=15000)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), label

    def save(key, apps):
        rows = trace()
        assert [row["app"] for row in rows] == apps.split()
        seen.update(apps.split())
        with page.expect_download() as download:
            form.get_by_text("Download report", exact=True).click()
        report = json.loads(download.value.path().read_text("utf8"))
        assert report["journey"] == key and report["calls"] == rows
        reports[key] = report
        return rows

    visit("expedition")
    seen.update(row["app"] for row in trace())
    visit("supply")
    act("Forecast stock", "Shortlist the boats")
    form.locator("select").select_option("22")
    act("Compare with roster", "Balance stock and cost")
    visit("dispatch")
    act("Start session", "Lay out the reports")
    visit("supply")
    act("Rank boats", "Book a crossing")
    form.locator("select").select_option("Barge")
    act("Record booking", "The Supply Run complete")
    sim, compare, weigh, decide = save("supply", "simulate compare weigh decide")
    stock = {r["delta"]: r["finals"][0] for r in sim["result"]["outcome_summary"]}
    shortlist = compare["input"]["records"][0]
    assert [row["stock"] for row in shortlist] == [22, 30]
    assert all(stock[r["rate"]] == r["stock"] for r in shortlist)
    assert list(weigh["input"]["option_scores"]) == compare["result"]["matches"]
    assert decide["input"]["options"] == weigh["result"]["ranking"]
    assert decide["input"]["options"][0] == "Barge"
    assert decide["result"]["decision"]["option"] == "Cutter"
    act("Undo last action", "Book a crossing")
    assert len(trace()) == 3
    act("Record booking", "The Supply Run complete")
    assert trace()[-1]["result"]["decision"]["option"] == "Barge"

    visit("dispatch")
    act("Tile sessions", "Collect the notes")
    act("Run batch", "Prepare the handover")
    form.locator("input").fill("Evening watch")
    act("Produce bulletin", "The Dispatch Desk complete")
    launch, arrange, command, work = save("dispatch", "launch arrange command work")
    sessions = launch["result"]["session_state"]
    assert sessions.keys() == arrange["input"]["surfaces"].keys()
    pos = arrange["result"]["positions"]
    order = sorted(pos, key=lambda k: (sessions[k] != "active", pos[k][0], pos[k][1]))
    assert [arg["document"] for arg in command["input"]["arguments"]] == [
        f"Update · {key} — " for key in order]
    text = "\n".join(row["revised_document"] for row in command["result"]["result"])
    assert work["input"]["document"] == text
    assert work["result"]["revised_document"] == "# Evening watch\n\n"+text+"\n"

    visit("signal")
    act("Join transmissions", "Tune the receiver")
    form.locator("select").select_option("Gold")
    act("Find stations", "Check the exact phrase")
    act("Verify report", "Flag a lead")
    act("Apply rule", "The Missing Signal complete")
    assert not trace()[-1]["result"]["conclusions"]["established"]
    act("Start over", "Rebuild the radio log")
    form.locator("select").select_option("Dusk")
    act("Join transmissions", "Tune the receiver")
    form.locator("select").select_option("Gold")
    act("Find stations", "Check the exact phrase")
    act("Verify report", "Flag a lead")
    form.locator("select").select_option("Grove")
    act("Apply rule", "The Missing Signal complete")
    connect, relate, verify, infer = save("signal", "connect relate verify infer")
    logs = connect["result"]["combined_records"]
    assert all(relate["input"]["entities"][r["id"]] == [r["left"]["channel"]] for r in logs)
    sources = {k for r in relate["result"]["relationships"] if "Receiver" in r["pair"]
               for k in r["pair"] if k != "Receiver"}
    assert sources == set(verify["input"]["evidence"]) == {"Grove"}
    assert verify["result"]["verdict"] in infer["input"]["premises"]
    assert "source="+verify["result"]["citations"][0] in infer["input"]["premises"]
    assert infer["result"]["conclusions"]["established"]

    visit("apprentice")
    form.locator("select").select_option("left")
    act("Retrieve entry", "Make a study card")
    act("Define term", "Find the term in context")
    form.locator("input").fill("Check the light")
    form.get_by_text("Build question").click()
    expect(form.get_by_role("status")).to_contain_text("Include the term")
    assert len(trace()) == 2
    form.locator("input").fill("Check the port light")
    act("Build question", "Name the term")
    assert not page.locator("#handoffs").count()
    form.locator("input").fill("stern")
    act("Check recall", "Draft a study update")
    assert not trace()[-1]["result"]["feedback"]["correct"]
    act("Undo last action", "Name the term")
    form.locator("input").fill("Port")
    act("Check recall", "Draft a study update")
    act("Draft update", "The Navigator’s Apprentice complete")
    recall, define, think, learn, speak = save("apprentice", "recall define think learn speak")
    assert define["input"]["term"] == recall["result"]["references"][0]
    assert define["input"]["context"]["meaning"] == recall["result"]["matches"][0]
    term = define["result"]["definition"]
    assert think["input"]["context"]["terms"] == {term["term"]:term["meaning"]}
    definitions = think["result"]["interpretations"][0]["definitions"]
    assert definitions[learn["input"]["criteria"]["answer"]] in learn["input"]["criteria"]["prompt"]
    assert learn["result"]["feedback"]["correct"]
    assert learn["result"]["next_review"]["due"] in speak["result"]["message"]
    assert seen == set(names), seen ^ set(names)
    expect(page.locator(".coverage")).to_have_text("25 / 25 prototypes run")
    expect(page.locator(".journey-menu a")).to_have_count(5)
    page.locator("#playground").click()
    page.locator(".apps").first.wait_for()
    print("All five journeys passed with 25 distinct engines, alternative outcomes and report checks", flush=True)
    return reports
