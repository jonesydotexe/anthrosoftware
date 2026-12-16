"""Black-box tests of all assess operations."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def run(op, data, code=0):
    proc = subprocess.run([sys.executable, "-B", str(root / "anthro"), "assess", op],
                          input=data, capture_output=True, cwd=root / "tests", timeout=10)
    assert proc.returncode == code, (op, proc.stderr)
    assert bool(proc.stderr) == bool(code)
    if code == 3:
        assert b"record 2" in proc.stderr
    return [json.loads(line) for line in proc.stdout.splitlines()]


row = b'{"observations":[0,null,1,2],"criteria":{"min":0,"max":1}}\n'
for op, expected in {
    "observe": {"available": 3, "total": 4},
    "identify": {"outside": [3]},
    "measure": {"min": "0", "max": "2"},
    "estimate": {"mean": "1"},
    "evaluate": {"status": "fail"},
}.items():
    assert run(op, row * 2) == [{"findings": expected, "evidence_gaps": [1]}] * 2

for series, status in [([], "unknown"), ([None], "unknown"), ([0, None], "unknown"),
                       ([0, 1], "pass"), ([-1], "fail")]:
    data = json.dumps({"observations": series, "criteria": {"min": 0, "max": 1}})
    assert run("evaluate", (data + "\n").encode())[0]["findings"]["status"] == status
assert run("estimate", b'{"observations":[0.1,0.2]}\n')[0]["findings"]["mean"] == "0.15"
assert run("estimate", b'{"observations":[]}\n')[0]["findings"]["mean"] is None
assert run("measure", b'{"observations":[null]}\n')[0]["findings"]["max"] is None
assert run("observe", b"") == []
assert run("rank", row, 2) == []
valid = run("evaluate", row)
for series, limits in [([True], {"min": 0}), (["1"], {"max": 1}), ([], {}),
                       ([], {"min": 2, "max": 1}), ([], {"min": None}),
                       ([1e19], {"max": 0}), ([], {"bad": 2}), (None, {"min": 1})]:
    invalid = json.dumps({"observations": series, "criteria": limits})
    assert run("evaluate", row + (invalid + "\n").encode() + row, 3) == valid
print("assess passed five operations, inclusive bounds, missing data and invalid streams")
