"""Test two independent builds, clean extraction and actual CLI composition."""
import json
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
builder = runpy.run_path(str(root / "scripts/package_cli.py"))
with tempfile.TemporaryDirectory(prefix="anthro clean ") as tmp:
    directory = Path(tmp)
    a, b = directory / "a.zip", directory / "b.zip"
    digest = builder["build"](a)
    assert digest == builder["build"](b)
    with ZipFile(a) as archive:
        assert archive.testzip() is None
        assert archive.getinfo(builder["NAME"] + "/anthro").external_attr >> 16 == 0o100755
        archive.extractall(directory)
    package = directory / builder["NAME"]

    # Exercise the extracted contract without site packages or inherited PYTHONPATH.
    session = package / "core/session"
    assert {p.name for p in session.iterdir()} == {"README.md", "demo.jsonl", "v1.json"}
    for path in session.iterdir():
        assert path.read_bytes() == (root / "core/session" / path.name).read_bytes().replace(b"\r\n", b"\n")
    demo = subprocess.run(
        [sys.executable, "-E", "-S", "-B", "-m", "tools.session"], cwd=package,
        input=(session / "demo.jsonl").read_bytes(), capture_output=True, timeout=30, check=True)
    assert not demo.stderr, demo.stderr
    events = [json.loads(line)["event"] for line in demo.stdout.splitlines()]
    assert [e["kind"] for e in events] == ["outcome"] * 3 + ["rejected", "recovered"]
    assert events[-1]["retry_of"] == events[-2]["step"] == 4
    print("Packaged session demo and recovery passed")

    def launch(script, *args, code=0):
        p = subprocess.run([sys.executable, "-I", "-B", str(package / script), *args],
                           cwd=directory, capture_output=True, timeout=120)
        assert p.returncode == code, (script, p.stderr)
        assert bool(p.stderr) == bool(code)
        return p.stdout.decode("utf-8")

    cases = [json.loads(line) for line in launch("tests/portfolio.py", "--examples").splitlines()]
    assert len({item["command"] for item in cases}) == 125
    assert "Replayed 125" in launch("tests/portfolio.py", "--replay")
    exact = launch("examples/route.py")
    assert "Minute 10 · Reach Garden" in exact and "Minute 20 · Reach Tower" in exact
    assert "Fits the budget." in exact
    assert "Allow 5 more minutes." in launch("examples/route.py", "--minutes", "15")
    assert not launch("examples/route.py", "--minutes", "-1", code=2)
    print(sys.platform, "clean archive and five-domain workflow passed", digest)
