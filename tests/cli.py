"""Exercise the stream contract with synthetic data only."""
import io
import json
import runpy
from pathlib import Path

check = runpy.run_path("tools/check-cli.py")["check"]
domains = json.loads(Path("core/taxonomy.json").read_text(encoding="utf-8"))["domains"]


def expect(args, data, code, result=b""):
    output, errors = io.BytesIO(), io.StringIO()
    assert check(args.split(), io.BytesIO(data), output, errors) == code
    assert output.getvalue() == result
    assert bool(errors.getvalue()) == bool(code)
    return output.getvalue()


count = 0
for domain in domains:
    for app in domain["categories"]:
        for op in app["operations"]:
            for side in ("inputs", "outputs"):
                data = (json.dumps(dict.fromkeys(app[side], 1)) + "\n").encode()
                expect(f"{side} {app['name']} {op}", data, 0, data)
                count += 1
assert count == 250

args = "inputs plan schedule"
good = b'{"tasks":["a"]}\n'
expect(args, b"", 0)
expect(args, good * 2, 0, good * 2)
expect("inputs plan invent", good, 2)
expect("inputs missing schedule", good, 2)
expect("", good, 2)
for bad in (b"\n", b"[]\n", b"{}\n", good[:-1], b'{"tasks":1,"tasks":2}\n',
            b'{"tasks":NaN}\n', b'{"tasks":"\xff"}\n', b'{"schedule":1}\n'):
    expect(args, good + bad + good, 3, good)
closed = io.BytesIO()
closed.close()
assert check(args.split(), closed, io.BytesIO(), io.StringIO()) == 1

# Explicit adapter between two proposed interfaces.
ranked = b'{"ranking":["A","B"]}\n'
record = json.loads(expect("outputs weigh rank", ranked, 0, ranked))
mapped = (json.dumps({"options": record["ranking"]}) + "\n").encode()
expect("inputs decide select", mapped, 0, mapped)
print("250 stream checks passed plus adapter, framing and failure cases")
