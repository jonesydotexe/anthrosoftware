"""Build a same-origin Pyodide distribution from a pinned archive and reviewed Git blobs."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import tarfile
from urllib.request import urlopen

VERSION = "0.29.3"
ARCHIVE = f"https://registry.npmjs.org/pyodide/-/pyodide-{VERSION}.tgz"
DIGEST = "924f3167d6bf5e553bda392615eaa82edd82a9cffc32a1cc49853a926b148c5c"
FILES = ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json")
DIRECTORY = f"demos/pyodide-{VERSION}"
BUNDLE = "demos/engines.json"
OFFLINE = "demos/offline.js"
GENERATED = {BUNDLE, OFFLINE, *(f"{DIRECTORY}/{name}" for name in FILES)}
MODULES = """
__init__ fields streams world
assess weigh compare decide review
create explore inhabit simulate portray
launch command work arrange store
define relate verify connect infer
recall speak plan learn think
""".split()
SOURCES = ["anthro", "core/taxonomy.json", *(f"tools/{name}.py" for name in MODULES)]


def runtime_files():
    cached = os.environ.get("PYODIDE_TGZ")
    with (Path(cached).open("rb") if cached else urlopen(ARCHIVE, timeout=60)) as stream:
        data = stream.read(16 * 1024 * 1024)
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError("Unexpected Pyodide archive digest")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as package:
        for name in FILES:
            member = package.getmember("package/" + name)
            if not member.isfile():
                raise ValueError(name)
            yield f"{DIRECTORY}/{name}", package.extractfile(member).read()


def offline_worker(output, script):
    paths = ["index.html", "app.js", "play.js", "missions.js", "journey.js", "showcase.js", "worker.js", "style.css", "examples.json",
             "engines.json", "../core/taxonomy.json", *(f"pyodide-{VERSION}/{f}" for f in FILES)]
    inventory = {}
    for path in paths:
        digest = hashlib.sha256((output / "demos" / path).read_bytes()).digest()
        inventory["./" if path == "index.html" else path] = "sha256-" + base64.b64encode(digest).decode()
    manifest = json.dumps(inventory, sort_keys=True).encode()
    revision = hashlib.sha256(manifest + script).hexdigest()
    return b'"use strict";\nconst revision="' + revision.encode() + b'", inventory=' + manifest + b';\n' + script


def build(output, read_blob):
    sources = {name: read_blob(name).decode("utf8") for name in SOURCES}
    with (output / BUNDLE).open("x", encoding="utf8", newline="\n") as file:
        json.dump(sources, file, separators=(",", ":"))
    (output / DIRECTORY).mkdir()
    for name, data in runtime_files():
        with (output / name).open("xb") as file:
            file.write(data)
    with (output / OFFLINE).open("xb") as file:
        file.write(offline_worker(output, read_blob(OFFLINE)))
    return GENERATED
