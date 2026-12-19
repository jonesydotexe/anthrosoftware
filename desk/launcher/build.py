#!/usr/bin/env python3
"""Build the pinned fuzzy launcher and retain its source, patch and licence."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import tomllib
import urllib.request

HERE = Path(__file__).resolve().parent

def download(url, sha256, limit, size=None):
    with urllib.request.urlopen(url, timeout=30) as response:
        data = response.read(limit + 1)
    if len(data) > limit or (size is not None and len(data) != size):
        raise ValueError("unexpected download size: " + url)
    if hashlib.sha256(data).hexdigest() != sha256:
        raise ValueError("checksum mismatch: " + url)
    return data

def build(destination):
    manifest = tomllib.loads((HERE / "sources.toml").read_text())
    with tempfile.TemporaryDirectory() as temporary:
        root = Path(temporary)
        archive = root / ("dmenu-" + manifest["version"] + ".tar.gz")
        patch = root / "fuzzy.diff"
        archive.write_bytes(download(manifest["url"], manifest["sha256"], 1048576, manifest["size"]))
        patch.write_bytes(download(manifest["fuzzy_patch_url"], manifest["fuzzy_patch_sha256"], 262144))
        subprocess.run(["sh", str(HERE / "build.sh"), str(archive), str(patch)],
                       env=os.environ | {"DESTDIR": str(destination), "DMENU_SHA256": manifest["sha256"]},
                       check=True)
        source = destination / "desk-dmenu-source"
        source.mkdir(exist_ok=True)
        for path in (archive, patch, HERE / "sources.toml"):
            shutil.copy2(path, source / path.name)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination.resolve())
