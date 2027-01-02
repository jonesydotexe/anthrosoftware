"""Acceptance checks through the actual offline example."""
import json
from pathlib import Path
import subprocess
import sys

script = Path(__file__).resolve().parents[1] / "examples/store_batch.py"


def run(data, status=0):
    proc = subprocess.run([sys.executable, "-I", "-B", str(script)], input=data,
                          capture_output=True, timeout=10)
    assert proc.returncode == status, proc.stderr
    if status:
        assert b"private" not in proc.stderr
    else:
        assert not proc.stderr
    return proc.stdout


def line(steps, state=None):
    return json.dumps({"collection": {} if state is None else state,
                       "steps": steps}).encode() + b"\n"


def step(op, **request):
    return {"operation": op, "object_id": "a", "storage_request": request}


save = step("save", value="private λ")
copy = step("copy", to="backup")
delete = step("delete", confirm="a")
good = line([save, copy, step("load"), delete])
output = run(good)
result = json.loads(output)
assert result["receipts"][2]["value"] == "private λ"
assert result["object_state"] == {"items": {"backup": "private λ"}, "archive": {}}
archived = run(line([save, step("archive")], result["object_state"]))
assert json.loads(archived)["object_state"]["archive"] == {"a": "private λ"}
for steps in ([], [save, save], [save, copy, copy], [save, step("delete")],
              [save, step("delete", confirm="b")], [save, step("unknown")],
              [save, dict(delete, collection={})], [save] + [step("load")] * 100):
    assert run(line(steps), 3) == b""
for bad in (good[:-1], good.replace(b'"steps":', b'"steps": [], "steps":'),
            good.replace(b'{}', b'{"items":{"a":false}}'), b"\xff\n"):
    assert run(bad, 3) == b""
assert run(good + line([delete]), 3) == output
assert run(b"") == b""
print("Store batch acceptance passed")
