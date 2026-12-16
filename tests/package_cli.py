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
