"""Verify world construction through the real command launcher."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def run(op, rows, code=0):
    data = b"".join((json.dumps(r) + "\n").encode() for r in rows)
    p = subprocess.run([sys.executable, "-B", str(root / "anthro"), "create", op],
                       cwd=root / "tests", input=data, capture_output=True, timeout=15)
    assert p.returncode == code and bool(p.stderr) == bool(code), p.stderr
    if code == 3:
        assert b"record 2" in p.stderr
    return [json.loads(line)["world_specification"] for line in p.stdout.splitlines()]


names = ["Port", "Café", "Bridge"]
row = {"brief": "A floating library", "constraints": {"seed": 7, "names": names, "layout": "ring"}}
assert "places" not in run("invent", [row])[0]
assert run("design", [row])[0]["places"] == [{"id": p} for p in ("p1", "p2", "p3")]
draft = run("compose", [row])[0]
assert [p["name"] for p in draft["places"]] == names and "links" not in draft
built = run("build", [row])[0]
assert built["links"] == [["p1", "p2"], ["p2", "p3"], ["p3", "p1"]]
assert all("event" not in p for p in built["places"])
cases = [row] + [dict(row, constraints={"count": n, "layout": layout})
                 for layout in ("star", "chain", "ring")
                 for n in range(3 if layout == "ring" else 1, 65)]
worlds = run("generate", cases)
assert worlds == run("generate", cases)
for world, request in zip(worlds, cases):
    places = world["places"]
    ids = {p["id"] for p in places}
    assert len(ids) == len({p["name"] for p in places}) == request["constraints"].get("count", 3)
    assert all(p["event"] for p in places)
    seen = {world["starting_point"]}
    for a, b in world["links"]:
        assert a in seen and b in ids and a != b
        if world["layout"] == "star":
            assert a == "p1"
        seen.add(b)
    assert seen == ids
    assert len(world["links"]) == len(ids) - 1 + (world["layout"] == "ring")
for limits in ({"count": True}, {"count": 65}, {"count": 0}, {"layout": "ring", "count": 2},
               {"names": ["A", "A"]}, {"seed": 1.5}, {"count": 2, "names": ["A"]},
               {"unknown": 1}, {"layout": "invalid"}):
    assert run("generate", [row, dict(row, constraints=limits), row], 3) == worlds[:1]
assert run("generate", [row, {"brief": " "}], 3) == worlds[:1]
assert run("generate", []) == []
assert run("invalid", [row], 2) == []
print("create passed five operations, 190 layout/size combinations and invalid inputs")
