#!/usr/bin/env python3
"""Explicit user-local install. Never changes the display manager or system files."""
import argparse
import hashlib
import os
import shlex
import shutil
import sys
import tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parent
FILES = ("deskctl.py", "effects.py", "measure.py", "manifest.toml", "readme.md",
         "session/start.sh", "session/nested.sh", "bin/deskctl", "bin/desk-menu", "bin/desk-control")
OPTIONAL_FILES = ("session/launch.sh", "session/launcher.py", "bin/desk-launch", "bin/desk-capture")

def runtime_files(base):
    return FILES + tuple(name for name in OPTIONAL_FILES if (base / name).is_file())

WRAPPERS = {"desk-preview": "session/nested.sh", "desk-session": "session/start.sh"}
MARKER = "commonworks-desk-v1\n"

def digest(base):
    h = hashlib.sha256()
    for name in runtime_files(base):
        h.update(name.encode() + b"\0" + (base / name).read_bytes() + b"\0")
    return h.hexdigest()[:20]

class Deployment:
    def __init__(self, prefix):
        self.root = prefix.resolve() / "share/desk"
        self.bin = prefix.resolve() / "bin"
        self.marker = self.root / ".desk-owned"
        self.releases = self.root / "releases"

    def wrapper(self, relative):
        path = shlex.quote(str(self.root / "current" / relative))
        return f'#!/bin/sh\n# commonworks desk managed launcher\nexec sh {path} "$@"\n'

    def check(self, new=False):
        if self.root.is_symlink() or self.releases.is_symlink():
            raise ValueError("refusing redirected deployment directory")
        if self.root.exists() and (not self.marker.is_file() or self.marker.is_symlink() or self.marker.read_text() != MARKER):
            raise ValueError("existing deployment directory is not managed by desk")
        if not new and not self.marker.exists():
            raise ValueError("desk is not installed")
        for name, relative in WRAPPERS.items():
            path = self.bin / name
            if path.is_symlink() or (path.exists() and (not path.is_file() or path.read_text() != self.wrapper(relative))):
                raise ValueError(f"will not overwrite unrelated launcher: {path}")

    def target(self, name="current"):
        path = self.root / name
        if not path.is_symlink():
            if path.exists():
                raise ValueError(f"unexpected non-symlink: {path}")
            return None
        value = Path(os.readlink(path))
        if len(value.parts) != 2 or value.parts[0] != "releases" or len(value.name) != 20 or any(c not in "0123456789abcdef" for c in value.name):
            raise ValueError("unexpected release link")
        resolved = self.root / value
        if resolved.is_symlink() or not resolved.is_dir():
            raise ValueError("release is missing")
        return str(value)

    def link(self, name, value):
        with tempfile.TemporaryDirectory(dir=self.root) as temp:
            path = Path(temp) / name
            path.symlink_to(value)
            os.replace(path, self.root / name)

    def install(self, base=BASE):
        self.check(new=True)
        self.root.mkdir(parents=True, exist_ok=True)
        self.marker.write_text(MARKER)
        self.releases.mkdir(exist_ok=True)
        self.bin.mkdir(parents=True, exist_ok=True)
        current = self.target()
        self.target("previous")
        identity = digest(base)
        destination = self.releases / identity
        if destination.exists():
            if destination.is_symlink() or digest(destination) != identity:
                raise ValueError("existing release has been modified")
        else:
            with tempfile.TemporaryDirectory(dir=self.releases) as temp:
                stage = Path(temp) / "release"
                stage.mkdir()
                for name in runtime_files(base):
                    target = stage / name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(base / name, target)
                    target.chmod(0o755 if name.startswith(("session/", "bin/")) else 0o644)
                stage.rename(destination)
        new = "releases/" + identity
        if current and current != new:
            self.link("previous", current)
        self.link("current", new)
        for name, relative in WRAPPERS.items():
            path = self.bin / name
            if not path.exists():
                with path.open("x") as stream:
                    stream.write(self.wrapper(relative))
                path.chmod(0o755)
        return identity

    def rollback(self):
        self.check()
        old, current = self.target("previous"), self.target()
        if not old or not current:
            raise ValueError("no previous release to restore")
        if digest(self.root / old) != Path(old).name:
            raise ValueError("previous release was modified")
        self.link("current", old)
        self.link("previous", current)
        return Path(old).name

    def uninstall(self):
        self.check()
        self.target()
        self.target("previous")
        for name in WRAPPERS:
            (self.bin / name).unlink(missing_ok=True)
        (self.root / "current").unlink(missing_ok=True)
        (self.root / "previous").unlink(missing_ok=True)
        return "launchers removed; releases and preferences retained"

    def status(self):
        self.check()
        return {"current": self.target(), "previous": self.target("previous")}

def main():
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=["install", "rollback", "uninstall", "status"])
    p.add_argument("--prefix", type=Path, default=Path.home() / ".local")
    args = p.parse_args()
    try:
        if os.geteuid() == 0:
            raise ValueError("run as your ordinary desktop user, not root")
        print(getattr(Deployment(args.prefix), args.action)())
    except (OSError, ValueError) as exc:
        print("desk install:", exc, file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
