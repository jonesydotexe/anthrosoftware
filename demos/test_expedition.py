"""Acceptance scenarios shared by the staged browser and native runner."""
import json


def check_expedition(page):
    page.locator("#journey").click()
    form = page.locator(".journey-form")

    def act(label, destination):
        form.get_by_role("button", name=label, exact=True).click()
        page.get_by_role("heading", name=destination, exact=True).wait_for(timeout=30000)

    def trace():
        return json.loads(page.locator("#handoffs pre").text_content())

    def change(label, value):
        page.get_by_label(label, exact=True).fill(str(value))

    act("Generate island", "Choose your destination")
    assert page.url.endswith("#expedition")
    act("Find route", "Set your pace")
    act("Build schedule", "Beat the tide")
    change("Minutes until high tide", 25)
    act("Check deadline", "The tide will turn first")
    act("Defer departure", "Departure deferred")
    assert trace()[-1]["result"]["decision"]["status"] == "deferred"
    act("Revise pace", "Set your pace")
    assert [row["app"] for row in trace()] == ["create", "explore"]
    change("Minutes per leg", 5)
    act("Build schedule", "Beat the tide")
    change("Minutes until high tide", 25)
    act("Check deadline", "Within the deadline")
    act("Set out for Beacon", "Quay → Grove")
    act("Walk to Grove", "Grove → Falls")
    page.locator("#playground").click()
    page.locator(".apps").first.wait_for()
    page.locator("#journey").click()
    act("Walk to Falls", "Falls → Ridge")
    act("Walk to Ridge", "Ridge → Beacon")
    change("Actual minutes this leg", 15)
    act("Walk to Beacon", "Trace your crossing")
    act("Portray the route", "Did you make it?")
    act("Review arrival", "Late arrival · revise plan")
    act("Save expedition", "Expedition complete")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    rows = trace()
    assert list(dict.fromkeys(c["app"] for c in rows)) == [
        "create", "explore", "plan", "assess", "decide", "inhabit", "portray", "review", "store"]
    create, explore, plan, assess, decide, enter, *tail = rows
    world = create["result"]["world_specification"]
    assert explore["input"]["world_specification"] == world
    path = explore["result"]["paths"][0]
    assert list(plan["input"]["tasks"]) == path[1:]
    assert assess["input"]["observations"] == [plan["result"]["schedule"][-1]["end"]] == [20]
    assert assess["result"]["findings"]["status"] == "pass"
    assert assess["result"]["findings"]["status"] in decide["input"]["rationale"]
    assert enter["input"]["world_state"] == create["result"]
    assert decide["result"]["decision"]["option"] in enter["input"]["action"]["role"]
    state = enter["result"]["next_state"]
    visited = [state["participants"]["Explorer"]["place"]]
    for step in tail[:4]:
        assert step["input"]["world_state"] == state
        state = step["result"]["next_state"]
        visited.append(state["participants"]["Explorer"]["place"])
    frames, story, actual, review, save, load = tail[4:]
    assert frames["input"]["scene"]["path"] == visited == path
    assert story["input"] == frames["input"]
    assert actual["input"]["observations"] == [30]
    assert review["input"]["decision"] == decide["result"]["decision"]
    assert review["input"]["outcome"]["option"] == frames["result"]["representation"][-1]["title"]
    assert review["result"]["discrepancies"] == ["goal_missed"]
    assert load["input"]["collection"] == save["result"]["object_state"]
    with page.expect_download() as download:
        form.get_by_text("Download journal").click()
    report = json.loads(download.value.path().read_text("utf8"))
    assert report == json.loads(load["result"]["receipt"]["value"])
    assert report["review"] == review["result"] and report["visited"] == visited
    assert [leg["minutes"] for leg in report["legs"]] == [5, 5, 5, 15]
    act("Start over", "Chart your island")
    assert not page.locator("#handoffs").count()
    form.get_by_role("combobox", name="Trails").select_option("ring")
    act("Generate island", "Choose your destination")
    act("Find route", "Set your pace")
    assert trace()[-1]["result"]["paths"] == [["p1", "p5"]]
    act("Build schedule", "Beat the tide")
    act("Check deadline", "Within the deadline")
    act("Set out for Beacon", "Quay → Beacon")
    act("Walk to Beacon", "Trace your crossing")
    act("Portray the route", "Did you make it?")
    act("Review arrival", "Arrived on time")
    act("Save expedition", "Expedition complete")
    assert trace()[-3]["result"]["discrepancies"] == []
    page.locator("#playground").click()
    page.locator(".apps").first.wait_for()
    print("Expedition passed: defer, replan, resume, late arrival, handoffs, download and on-time shortcut", flush=True)
