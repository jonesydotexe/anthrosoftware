"""Build the dependency-free DEV CLI archive using Python 3.11+."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
NAME = "anthro-0.2.0-dev.1"


def build(destination):
    files = ["anthro", "core/taxonomy.json", "examples/route.py", "tests/portfolio.py",
             "docs/commands.md", "docs/cli.md", "docs/choice.md", "docs/package.md"]
    files.extend("core/session/" + name for name in ("README.md", "demo.jsonl", "v1.json"))
    files.extend("docs/" + name + ".md" for name in
                 ("assess", "weigh", "compare", "decide", "review", "create", "explore", "inhabit"))
    files.extend(p.relative_to(ROOT).as_posix() for p in (ROOT / "tools").glob("*.py"))
    with ZipFile(destination, "x") as archive:
        for rel in sorted(files):
            path = ROOT / rel
            if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
                raise ValueError("unexpected package path")
            info = ZipInfo(NAME + "/" + rel)
            info.create_system = 3
            info.external_attr = (0o100755 if rel == "anthro" else 0o100644) << 16
            archive.writestr(info, path.read_bytes().replace(b"\r\n", b"\n"))
    return hashlib.sha256(destination.read_bytes()).hexdigest()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new ZIP file")
    args = parser.parse_args()
    if args.output.exists():
        parser.error("output already exists")
    print(build(args.output), args.output)
