"""Test the real launcher and the proposed decide input adapter."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def run(op, rows, code=0):
    data = b"".join((json.dumps(row) + "\n").encode() for row in rows)
    p = subprocess.run([sys.executable, "-B", str(root / "anthro"), "weigh", op],
                       input=data, capture_output=True, cwd=root / "tests", timeout=10)
    assert p.returncode == code and bool(p.stderr) == bool(code), (op, p.stderr)
    if code == 3:
        assert b"record 2" in p.stderr
    return [json.loads(s) for s in p.stdout.splitlines()]


w = {"weights": {"x": 3, "y": 1, "z": 0}}
a = {"x": 2, "y": 6, "z": 999}
b = {"x": 4, "y": -2, "z": 0}
row = dict(w, option_scores={"B": b, "A": a})
assert run("balance", [w]) == [{"contributions": {"x": "0.75", "y": "0.25", "z": "0"}}]
assert run("prioritise", [{"weights": {"b": 1, "a": 1, "c": 2}}]) == [{"ranking": ["c", "a", "b"]}]
assert run("value", [row])[0]["contributions"]["B"] == {"x": "3", "y": "-0.5", "z": "0"}
assert run("score", [row]) == [{"contributions": {"B": "2.5", "A": "3"}}]
tie = dict(w, option_scores={"Z": a, "D": a})
scaled = dict(row, weights={"x": 0.3, "y": 0.1, "z": 0})
results = run("rank", [row, tie, scaled])
assert [r["ranking"] for r in results] == [["A", "B"], ["D", "Z"], ["A", "B"]]
adapter = json.dumps({"options": results[0]["ranking"]}) + "\n"
p = subprocess.run([sys.executable, "-B", "tools/check-cli.py", "inputs", "decide", "select"],
                   cwd=root, input=adapter.encode(), capture_output=True, timeout=10)
assert p.returncode == 0 and p.stdout == adapter.encode()
for bad in (w, dict(row, weights={"x": 0, "y": 0, "z": 0}),
            dict(row, weights={"x": 3, "y": -1, "z": 0}),
            dict(w, option_scores={"A": {"x": 1, "y": 2}}),
            dict(w, option_scores={"A": dict(a, z=True)}),
            dict(w, option_scores={"A": dict(a, extra=0)})):
    assert run("rank", [row, bad, row], 3) == results[:1]
assert run("rank", []) == []
assert run("select", [row], 2) == []
print("weigh passed all operations, ties, scaling, invalid data and decide input shape")
