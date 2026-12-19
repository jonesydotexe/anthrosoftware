"""Use actual create output and disconnected fixtures."""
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


cases = [{"brief": "Library", "constraints": {"layout": layout, "count": n}}
         for layout in ("chain", "star", "ring")
         for n in range(3 if layout == "ring" else 1, 65)]
worlds = run("create generate", cases)
found = run("explore discover", worlds)
routes = run("explore navigate", [dict(w, starting_point="p2", target="p" + str(c["constraints"]["count"]))
                                  if c["constraints"]["count"] > 1 else dict(w, target="p1")
                                  for w, c in zip(worlds, cases)])
for case, result, route in zip(cases, found, routes):
    n, shape = case["constraints"]["count"], case["constraints"]["layout"]
    assert set(result["reachable_places"]) == {f"p{i+1}" for i in range(n)}
    distance = max(0, n - 2)
    if shape == "ring":
        distance = min(distance, 2)
    if shape == "star" and n > 2:
        distance = 2
    assert len(route["paths"][0]) == distance + 1

world = {"places": [{"id": "a"}, {"id": "b", "name": "Café"}, {"id": "c", "event": "Café"}],
         "starting_point": "a", "links": [["b", "a"]]}
row = {"world_specification": world}
assert run("explore search", [dict(row, query="CAFÉ")]) == [
    {"reachable_places": ["b"], "paths": [["a", "b"]]}]
assert run("explore navigate", [dict(row, target="c")]) == [{"paths": []}]
assert run("explore investigate", [row])[0]["reachable_places"][1] == {
    "id": "b", "distance": 1, "neighbours": ["a"]}
walks = [dict(row, steps=2), dict(row, starting_point="c"), dict(worlds[-1], seed=7, steps=30)]
paths = run("explore wander", walks)
assert paths == run("explore wander", walks)
assert paths[:2] == [{"paths": [["a", "b", "a"]]}, {"paths": [["c"]]}]
assert len(paths[2]["paths"][0]) == 31
for bad in (dict(row, starting_point="z"), dict(row, steps=257), dict(row, seed=False),
            {"world_specification": dict(world, links=[["a", "z"]])},
            {"world_specification": dict(world, links=[["a", "b"], ["b", "a"]])}):
    assert run("explore wander", [walks[0], bad, row], 3) == paths[:1]
assert run("explore discover", []) == []
assert run("explore invalid", [row], 2) == []
print("explore passed 190 generated maps, disconnected paths, search, walks and invalid inputs")
