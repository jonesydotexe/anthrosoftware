"""Decision and outcome subprocess checks."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def run(cmd, rows, code=0):
    proc = subprocess.run([sys.executable, "-B", str(root / "anthro"), *cmd.split()],
                          input=b"".join((json.dumps(r) + "\n").encode() for r in rows),
                          cwd=root / "tests", capture_output=True, timeout=10)
    assert proc.returncode == code, proc.stderr
    assert bool(proc.stderr) == bool(code)
    if code == 3:
        assert b"record 2" in proc.stderr
    return [json.loads(line) for line in proc.stdout.splitlines()]


def case(op, actual, met):
    source = {"options": ["A"], "rationale": "budget"}
    decision = run("decide " + op, [source])[0]["decision"]
    return {"decision": decision, "outcome": {"option": actual, "goal_met": met}}


good = case("select", "A", True)
bad = case("commit", "B", False)
missing = dict(good, outcome={})
wait = case("defer", None, True)
reject = case("reject", "A", True)
accepted = case("accept", "A", True)
rows = [good, bad, missing, wait, reject, accepted]
checks = run("review check", rows)
assert [x["discrepancies"] for x in checks] == [
    [], ["option_mismatch", "goal_missed"], ["option_unknown", "goal_unknown"],
    [], ["rejected_option_used"], []]
assert [x["recommendations"]["confirmed"] for x in run("review confirm", rows)] == [
    True, False, False, False, False, True]
assert [x["recommendations"]["next"] for x in run("review reconsider", rows)] == [
    "retain", "reopen", "gather_evidence", "remain_deferred", "reopen", "retain"]
assert run("review reflect", [bad])[0]["recommendations"] == {
    "rationale": "budget", "observed": bad["outcome"]}
assert run("review revise", [bad])[0]["recommendations"]["actions"] == [
    "reconcile_execution", "revise_plan"]
assert run("review check", [dict(wait, outcome=good["outcome"])])[0]["discrepancies"] == [
    "acted_during_deferral"]
for invalid in (dict(good, outcome={"goal_met": 1}), dict(good, decision={}),
                dict(good, outcome={"extra": 1}), dict(good, outcome=None)):
    assert run("review check", [good, invalid, good], 3) == checks[:1]
assert run("review check", []) == []
assert run("review unknown", [good], 2) == []
print("review passed five operations and all decide statuses")

# A conflict takes precedence over missing goal evidence. Preserve both findings.
mixed = dict(wait, outcome={"option": "B"})
assert run("review reconsider", [mixed])[0] == {
    "discrepancies": ["acted_during_deferral", "goal_unknown"],
    "recommendations": {"next": "reopen"}}
assert run("review check", [dict(good, outcome={"option": None})])[0] == {
    "discrepancies": ["option_mismatch", "goal_unknown"]}
