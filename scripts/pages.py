"""Stage only reviewed, committed, regular blobs in a fresh Pages directory."""
from pathlib import Path
import hashlib
import json
import posixpath
import subprocess
import sys
import browser_runtime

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
    "demos/examples.json",
    "demos/play.js",
    "demos/missions.js",
    "demos/journey.js",
    "demos/showcase.js",
    "demos/worker.js",
    "demos/runtime-notices.md",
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


# These files are public only when reached from an approved runtime module.
CONDITIONAL = frozenset({"apps/think/notes.mjs", "apps/think/discovery.mjs"})


# Keep the old frontend publishable until the PWA entry points are present.
# Never use manifest-supplied names to expand the publication boundary.
PWA = frozenset("apps/think/" + path for path in (
    "manifest.webmanifest", "offline.mjs", "sw.js", "think-192.png", "think-512.png"
))


def requires_pwa(data):
    manifest = b"manifest.webmanifest" in data
    client = b"offline.mjs" in data
    if manifest != client:
        raise ValueError("Incomplete Think PWA entry points")
    return manifest


def verify_shell(folder, staged):
    # Parse the generated data line only. Never run the worker or follow its paths.
    line = next((s for s in (folder / "sw.js").read_text().splitlines()
                 if s.startswith("const assets=") and s.endswith(";")), "")
    if not line:
        raise ValueError("Missing Think offline inventory")
    expected = json.loads(line[len("const assets="):-1])
    actual = {}
    for name in staged:
        if name.startswith("apps/think/") and name != "apps/think/sw.js":
            path = name[len("apps/think/"):]
            key = "./" if path == "index.html" else path
            actual[key] = hashlib.sha256((folder / path).read_bytes()).hexdigest()
    if expected != actual:
        raise ValueError("Think offline inventory differs from staged runtime")
    manifest = json.loads((folder / "manifest.webmanifest").read_bytes())
    if (manifest.get("scope") != "./" or manifest.get("start_url") != "./"
            or {icon["src"] for icon in manifest["icons"]} != {"think-192.png", "think-512.png"}):
        raise ValueError("Invalid Think manifest scope or icons")


def dependencies(name, data):
    raw = subprocess.check_output(
        ["node", "--experimental-vm-modules", str(ROOT / "scripts/module-imports.mjs"), name],
        input=data, timeout=15)
    for spec in json.loads(raw):
        if not spec.startswith(("./", "../")):
            raise ValueError(f"Unsupported runtime import: {name} -> {spec}")
        target = posixpath.normpath(posixpath.join(posixpath.dirname(name), spec))
        if target not in PUBLIC and target not in CONDITIONAL:
            raise ValueError(f"Unapproved runtime import: {name} -> {spec}")
        yield target


def stage(output, root=ROOT):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root)

    output.mkdir()  # Refuse reused output, including a directory symlink.
    commit = git("rev-parse", "HEAD").strip().decode()
    def read_blob(name):
        record = git("ls-tree", "-z", commit, "--", name)
        mode = b"100755" if name == "anthro" else b"100644"
        if not record.startswith(mode + b" blob ") or record.split(b"\t", 1)[1] != name.encode() + b"\0":
            raise ValueError(f"Missing or non-regular public asset: {name}")
        return git("cat-file", "blob", record.split(b"\t")[0].split()[2].decode())

    pending = list(PUBLIC)
    staged = set()
    while pending:
        name = pending.pop()
        if name in staged:
            continue
        if any(not part or part.startswith(".") or not part.isascii()
               or not all(c.isalnum() or c in "-_." for c in part)
               for part in name.split("/")):
            raise ValueError(f"Invalid public path: {name}")
        data = read_blob(name)
        target = output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        if name == "apps/think/index.html" and requires_pwa(data):
            pending.extend(PWA)
        if name.endswith(".mjs"):
            pending.extend(dependencies(name, data))
        with target.open("xb") as stream:
            stream.write(data)
        staged.add(name)
    if staged & PWA:
        verify_shell(output / "apps/think", staged)
    if "demos/worker.js" in staged:
        staged.update(browser_runtime.build(output, read_blob))
    print(f"Staged {len(staged)} public files from {commit}")
    return staged


if __name__ == "__main__":
    stage(Path(sys.argv[1]))
