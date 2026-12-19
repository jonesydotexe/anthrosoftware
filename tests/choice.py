"""Exercise the five choice tools with synthetic supplier records."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def batch(command, rows):
    payload = b"".join((json.dumps(row) + "\n").encode() for row in rows)
    p = subprocess.run([sys.executable, "-B", str(root / "anthro"), *command.split()],
                       input=payload, capture_output=True, timeout=15, cwd=root / "tests")
    p.check_returncode()
    assert not p.stderr, (command, p.stderr)
    assert p.stdout.endswith(b"\n") and b"\r" not in p.stdout
    results = [json.loads(line) for line in p.stdout.splitlines()]
    assert len(results) == len(rows), command
    return results


# Scores are supplied preferences. Delivery times are a separate hard limit.
scores = {"A": {"quality": 9, "support": 7}, "B": {"quality": 7, "support": 9}}
cases = [
    # days by supplier, observed outcome, expected selection, next step
    ({"B": [3], "A": [5]}, {"option": "A", "goal_met": True}, "A", "retain"),
    ({"B": [4], "A": [6]}, {"option": "B", "goal_met": False}, "B", "reopen"),
    ({"B": [3], "A": [None]}, {}, "B", "gather_evidence"),
    ({"B": [6], "A": [None]}, {"option": None, "goal_met": True}, None, "remain_deferred"),
    ({"B": [4]}, {"option": "A", "goal_met": True}, "B", "reopen"),
]
rank = batch("weigh rank", [{"weights": {"quality": 2, "support": 1},
                             "option_scores": scores}])[0]["ranking"]
assert rank == ["A", "B"]
aligned = batch("compare match", [
    {"records": [[{"id": k} for k in rank], [{"id": k} for k in days]], "match_key": "id"}
    for days, *_ in cases])
requests = []
for (days, *_), result in zip(cases, aligned):
    for key in result["matches"]:
        requests.append({"observations": days[key], "criteria": {"max": 5}})
evaluations = iter(batch("assess evaluate", requests))
selections = []
for result in aligned:
    constraints = {k: ["missing record"] for k in rank if k not in result["matches"]}
    for key in result["matches"]:
        status = next(evaluations)["findings"]["status"]
        if status != "pass":
            constraints[key] = [status]
    selections.append({"options": rank, "constraints": constraints})
decisions = batch("decide select", selections)
reviews = []
for decision, request, (_, outcome, expected, _) in zip(decisions, selections, cases):
    assert decision["decision"]["option"] == expected
    assert decision["unresolved_conditions"] == request["constraints"]
    reviews.append({"decision": decision["decision"], "outcome": outcome})
results = batch("review reconsider", reviews)
assert [r["recommendations"]["next"] for r in results] == [c[3] for c in cases]
assert results[-1]["discrepancies"] == ["option_mismatch"]

# A failure after a valid prefix must stop the adapter before selection.
try:
    batch("assess evaluate", [requests[0], {}])
except subprocess.CalledProcessError as error:
    assert error.returncode == 3 and b"record 2" in error.stderr
    assert len(error.stdout.splitlines()) == 1
else:
    raise AssertionError("failed batch returned partial data")
print("choice passed five integrated cases and a partial-stream failure check")
