"""Run a two-participant session using the real command launcher."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def run(cmd, rows, code=0):
    p = subprocess.run([sys.executable, "-B", str(root / "anthro"), *cmd.split()],
                       input=b"".join((json.dumps(r) + "\n").encode() for r in rows),
                       capture_output=True, cwd=root / "tests", timeout=15)
    assert p.returncode == code and bool(p.stderr) == bool(code), p.stderr
    if code == 3:
        assert b"record 2" in p.stderr
    return [json.loads(line) for line in p.stdout.splitlines()]


world = run("create generate", [{"brief": "Harbour", "constraints": {"count": 3}}])[0]
path = run("explore navigate", [dict(world, target="p3")])[0]["paths"][0]
assert path == ["p1", "p2", "p3"]


def request(state, who="A", **action):
    return {"world_state": state, "participant": who, "action": action}


def step(op, record):
    result, replay = run("inhabit " + op, [record, record])
    assert result == replay
    state = result["next_state"]
    assert state["turn"] == record["world_state"].get("turn", 0) + 1
    assert state["world_specification"] == world["world_specification"]
    return state, result["events"][0]


first = request(world, role="guide")
state, event = step("embody", first)
assert event["place"] == "p1"
both, _ = step("embody", request(state, "B", role="guest"))
state = both
for place in path[1:]:
    state, event = step("interact", request(state, move=place))
    assert event["place"] == place
state, event = step("experience", request(state))
assert event["exits"] == ["p2"]
assert event["prompt"] == world["world_specification"]["places"][2]["event"]
state, event = step("adapt", request(state, role="keeper"))
assert event["previous_role"] == "guide"
state, event = step("roleplay", request(state, say="Welcome"))
assert event["speech"] == "Welcome" and event["role"] == "keeper"
assert state["participants"]["B"] == {"place": "p1", "role": "guest"}
assert state["turn"] == 7
for op, valid, invalid in [
    ("embody", first, request(both, role="guide")),
    ("interact", request(both, move="p2"), request(both, move="p3")),
    ("experience", request(both), request(both, "missing")),
    ("adapt", request(both, role="pilot"), request(both, role=" ")),
    ("roleplay", request(both, say="hi"), request(both, say=1)),
    ("experience", request(both), request(dict(both, turn=False))),
]:
    assert len(run("inhabit " + op, [valid, invalid, valid], 3)) == 1
assert run("inhabit experience", []) == []
assert run("inhabit unknown", [first], 2) == []
print("inhabit passed seven turns, replay, participant isolation and failure checks")
