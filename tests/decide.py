"""Exercise the launcher and the live weigh-to-decide handoff."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def run(command, rows, code=0):
    data = b"".join((json.dumps(row) + "\n").encode() for row in rows)
    proc = subprocess.run([sys.executable, "-B", str(root / "anthro"), *command.split()],
                          input=data, capture_output=True, cwd=root / "tests", timeout=10)
    assert proc.returncode == code, (command, proc.stderr)
    assert bool(proc.stderr) == bool(code)
    if code == 3:
        assert b"record 2" in proc.stderr
    return [json.loads(line) for line in proc.stdout.splitlines()]


ranked = run("weigh rank", [{"weights": {"fit": 1},
                             "option_scores": {"A": {"fit": 2}, "B": {"fit": 3}}}])
row = {"options": ranked[0]["ranking"]}
blocked = dict(row, constraints={"B": ["data missing"]})
all_blocked = dict(row, constraints={"A": ["pending"], "B": ["pending"]})
results = run("decide select", [row, blocked, all_blocked])
assert [x["decision"]["option"] for x in results] == ["B", "A", None]
assert results[1]["unresolved_conditions"] == blocked["constraints"]
assert results[2]["decision"]["status"] == "deferred"
single = {"options": ["A"], "rationale": "reviewed"}
for op, status in (("accept", "accepted"), ("reject", "rejected"),
                   ("commit", "committed"), ("defer", "deferred")):
    result = run("decide " + op, [single])[0]
    assert result["decision"] == {"status": status, "rationale": "reviewed",
                                  "option": None if op == "defer" else "A"}
    assert len(run("decide " + op, [single, {"options": ["A"]}], 3)) == 1
pending = dict(single, constraints={"A": ["approval"]})
assert run("decide reject", [pending])[0]["unresolved_conditions"] == pending["constraints"]
for op in ("accept", "commit"):
    for bad in (pending, dict(row, rationale="ambiguous")):
        assert len(run("decide " + op, [single, bad], 3)) == 1
for bad in ([], ["A", "A"], [False], [" "], None):
    assert run("decide select", [row, {"options": bad}, row], 3) == results[:1]
for bad in ({"X": []}, {"A": "pending"}, {"A": ["", ""]}, None):
    assert run("decide select", [row, dict(row, constraints=bad)], 3) == results[:1]
assert run("decide select", []) == []
assert run("decide rank", [row], 2) == []
print("decide passed five operations, blocked choices, invalid streams and weigh handoff")

selected, deferred = results[1]["decision"], results[2]["decision"]
observed = {"option": "A", "goal_met": True}
reviews = run("review reconsider", [
    {"decision": selected, "outcome": observed},
    {"decision": deferred, "outcome": observed},
    {"decision": deferred, "outcome": dict(observed, option=None)},
    {"decision": selected, "outcome": {}},
])
assert [r["recommendations"]["next"] for r in reviews] == [
    "retain", "reopen", "remain_deferred", "gather_evidence"]
assert reviews[1]["discrepancies"] == ["acted_during_deferral"]
