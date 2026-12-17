"""Offline CLI benchmark and import audit. Run from a checkout."""
import ast
import hashlib
import json
import platform
from pathlib import Path
from statistics import median
import subprocess
import sys
from time import perf_counter_ns

ROOT = Path(__file__).resolve().parents[1]
FILES = [ROOT / "anthro", *sorted((ROOT / "tools").glob("*.py"))]


def imports():
    names = set()
    for path in FILES:
        for node in ast.walk(ast.parse(path.read_text(encoding="utf8"))):
            if isinstance(node, ast.Import):
                names.update(item.name.split(".")[0] for item in node.names)
            if isinstance(node, ast.ImportFrom) and node.module:
                names.add(node.module.split(".")[0])
    names.discard("tools")
    return {"files": len(FILES), "stdlib": sorted(names & sys.stdlib_module_names),
            "other": sorted(names - sys.stdlib_module_names)}


def run(args, data):
    start = perf_counter_ns()
    p = subprocess.run([sys.executable, "-I", "-S", "-B", *args], cwd=ROOT,
                       input=data, capture_output=True, timeout=60, check=True)
    duration = (perf_counter_ns() - start) / 1e6
    if p.stderr:
        raise RuntimeError("unexpected diagnostics")
    return duration, p.stdout


def benchmark():
    examples = run(["tests/portfolio.py", "--examples"], b"")[1]
    fixtures = [json.loads(line) for line in examples.splitlines()]
    if len({x["command"] for x in fixtures}) != 125:
        raise ValueError("expected 125 commands")
    cases = [("python", ["-c", "pass"], b"", 0),
             ("launcher", ["anthro", "compare", "match"], b"", 0)]
    for command in ("assess evaluate", "explore navigate", "plan schedule",
                    "infer derive", "work calculate"):
        row = next(x["input"] for x in fixtures if x["command"] == command)
        line = json.dumps(row).encode() + b"\n"
        for n in (1, 1000):
            cases.append((command + "/" + str(n), ["anthro", *command.split()], line*n, n))
    samples = {k: [] for k, *_ in cases}
    outputs = {}
    for i in range(6):
        for key, args, data, count in (cases if i % 2 == 0 else reversed(cases)):
            elapsed, out = run(args, data)
            lines = out.splitlines()
            if len(lines) != count or (count and len(set(lines)) != 1):
                raise ValueError(key)
            if count and not isinstance(json.loads(lines[0]), dict):
                raise ValueError(key)
            if outputs.setdefault(key, out) != out:
                raise ValueError("non-repeatable output")
            if i:
                samples[key].append(round(elapsed, 3))
    return {"platform": sys.platform, "python": platform.python_version(),
            "fixture_sha256": hashlib.sha256(examples).hexdigest(), "imports": imports(),
            "median_ms": {k: median(v) for k, v in samples.items()}, "samples_ms": samples}


if __name__ == "__main__":
    print(json.dumps(benchmark(), indent=2))
