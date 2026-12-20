"""Stage only reviewed, committed, regular blobs in a fresh Pages directory."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = (
    "CHANGELOG.md",
    "app.js",
    "apps/think/app.mjs",
    "apps/think/core/complete/context.mjs",
    "apps/think/core/complete/index.mjs",
    "apps/think/core/rose/index.mjs",
    "apps/think/core/rose/rcca.mjs",
    "apps/think/core/rose/vocabulary.json",
    "apps/think/index.html",
    "apps/think/style.css",
    "core/taxonomy.json",
    "dashboard/index.html",
    "demos/README.md",
    "demos/app.js",
    "demos/index.html",
    "demos/style.css",
    "docs/architecture.md",
    "docs/commands.md",
    "index.html",
    "mytho/design/components/controls.css",
    "mytho/design/components/panels.css",
    "mytho/design/core/base.css",
    "mytho/design/core/geometry.css",
    "mytho/design/core/parameters.css",
    "mytho/design/style.css",
    "mytho/site/index.html",
    "mytho/site/portfolio/audit.json",
    "mytho/site/portfolio/changelog.json",
    "mytho/site/portfolio/metrics.json",
    "mytho/site/portfolio/projects.json",
    "mytho/site/src/app.js",
    "mytho/site/src/portfolio.js",
    "mytho/site/src/style.css",
    "style.css",
)


def stage(output, root=ROOT):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root)

    output.mkdir()  # Refuse reused output, including a directory symlink.
    commit = git("rev-parse", "HEAD").strip().decode()
    for name in PUBLIC:
        if any(not part or part.startswith(".") or not part.isascii()
               or not all(c.isalnum() or c in "-_." for c in part)
               for part in name.split("/")):
            raise ValueError(f"Invalid public path: {name}")
        record = git("ls-tree", "-z", commit, "--", name)
        if not record.startswith(b"100644 blob ") or record.split(b"\t", 1)[1] != name.encode() + b"\0":
            raise ValueError(f"Missing or non-regular public asset: {name}")
        oid = record.split(b"\t")[0].split()[2].decode()
        target = output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("xb") as stream:
            stream.write(git("cat-file", "blob", oid))
    print(f"Staged {len(PUBLIC)} public files from {commit}")


if __name__ == "__main__":
    stage(Path(sys.argv[1]))
