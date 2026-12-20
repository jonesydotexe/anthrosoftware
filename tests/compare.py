"""Black-box regression tests for the compare executable."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]


def invoke(args, data, code=0):
    p = subprocess.run([sys.executable, "-B", str(root / "anthro"), *args.split()],
                       input=data, capture_output=True, cwd=root / "tests", timeout=10)
    assert p.returncode == code, (args, p.returncode, p.stderr)
    assert bool(p.stderr) == bool(code)
    return p


def record(left, right):
    return (json.dumps({"records": [left, right], "match_key": "id"}) + "\n").encode()


left = [{"id": 3}, {"id": 1, "a": None, "z": [True]}, {"id": "1"}]
right = [{"id": 1, "z": [1]}, {"id": 3}, {"id": 2}]
data = record(left, right)
expected = {
    "match": {"matches": [3, 1]},
    "contrast": {"differences": {"added": [2], "removed": ["1"], "changed": [1]}},
    "distinguish": {"differences": [{"key": 1, "fields": ["a", "z"]}]},
    "test": {"matches": False},
    "eliminate": {"differences": ["1"]},
}
for op, result in expected.items():
    stream = invoke("compare " + op, data * 2).stdout
    assert stream.endswith(b"\n")
    assert list(map(json.loads, stream.splitlines())) == [result, result]

assert not invoke("compare match", b"").stdout
for case in (record([], []), record(left, left[::-1]),
             record([{"id": "é", "x": 1}], [{"x": 1.0, "id": "é"}])):
    assert json.loads(invoke("compare test", case).stdout) == {"matches": True}
for args in ("", "unknown schedule", "compare", "compare unknown", "compare match extra"):
    assert not invoke(args, data, 2).stdout
assert not invoke("plan schedule", data, 3).stdout
for bad in (record([{}], []), record([], [{"id": False}]), record(left, left * 2),
            record([{"id": ""}], []), record([], [None]), record([], {}),
            b'{"match_key":"id"}\n', b'{"records":[[],[]]}\n', b'{"records":[]}\n',
            b'{"records":[],"records":[]}\n', b"private-text\n", data[:-1]):
    p = invoke("compare match", data + bad, 3)
    assert b"record 2" in p.stderr and b"private-text" not in p.stderr
    assert p.stdout.splitlines() == [b'{"matches":[3,1]}']
assert len(invoke("compare match", data * 100, 0).stdout.splitlines()) == 100
print("compare passed all five operations, usage, invalid input and stream cases")

snapshot = {"match_key": "sku", "records": [
    [{"sku": "1", "x": None}, {"sku": 1, "info": {"ready": False}}],
    [{"sku": 1, "info": {"ready": 0}}, {"sku": "1", "y": None}]]}
payload = (json.dumps(snapshot) + "\n").encode()
assert json.loads(invoke("compare distinguish", payload).stdout) == {
    "differences": [{"key": "1", "fields": ["x", "y"]}, {"key": 1, "fields": ["info"]}]}
for op in ("match", "contrast", "distinguish"):
    for rows in ((left * 2, []), ([], right * 2)):
        assert not invoke("compare " + op, record(*rows), 3).stdout
