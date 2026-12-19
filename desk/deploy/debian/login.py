#!/usr/bin/env python3
"""Opt-in, standalone X11 login entry. Registration never changes XFCE or LightDM defaults."""
import argparse
import hashlib
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BASE))
from install import runtime_files

NATIVE = ("dwm", "desk-panel", "desk-colors", "LICENSE")
MARKER = "commonworks-desk-native-v1\n"
ENTRY = """[Desktop Entry]
Name=Desk (experimental)
Comment=CommonWorks lightweight X11 desktop
Type=Application
Exec=/usr/local/bin/commonworks-desk-login
TryExec=/usr/local/bin/commonworks-desk-login
DesktopNames=desk
"""
WRAPPER = """#!/bin/sh
# CommonWorks desk X11 login; runs only as the signed-in user.
set -eu
[ "$(id -u)" != 0 ] || { echo 'desk must not run as root' >&2; exit 1; }
: "${DISPLAY:?X11 DISPLAY required}"
release="$HOME/.local/share/desk-native/current"
[ -x "$release/build/dwm" ] && [ -f "$release/desk/session/start.sh" ] || {
  echo 'desk: no native build installed for this user; choose XFCE at the greeter' >&2
  exit 1
}
export XDG_CURRENT_DESKTOP=desk XDG_SESSION_DESKTOP=desk XDG_SESSION_TYPE=x11
set -- --wm "$release/build/dwm" --terminal
if command -v xrandr >/dev/null && xrandr --listactivemonitors | grep -qx 'Monitors: 1'; then
  if xdpyinfo | awk '/dimensions:/ {split($2,a,"x"); if(a[1]>=640 && a[2]>=540) ok=1} END {exit !ok}'; then
    set -- "$@" --panel
  fi
fi
exec sh "$release/desk/session/start.sh" "$@"
"""

def contents(build, base=BASE):
    files = {"desk/" + name: base / name for name in runtime_files(base)}
    for name in NATIVE:
        source = build / name
        if not source.is_file() or (name in ("dwm", "desk-panel") and not os.access(source, os.X_OK)):
            raise ValueError(f"incomplete native build: {source}")
        files["build/" + name] = source
    candidate = build / "desk-dmenu"
    if candidate.is_file() and os.access(candidate, os.X_OK):
        files["desk/bin/desk-dmenu"] = candidate
    notice = build / "desk-dmenu.LICENSE"
    if notice.is_file():
        files["build/desk-dmenu.LICENSE"] = notice
    return files

def identity(files):
    h = hashlib.sha256()
    for name, path in sorted(files.items()):
        h.update(name.encode() + b"\0" + path.read_bytes() + b"\0")
    return h.hexdigest()[:20]

class Native:
    def __init__(self, home):
        self.root = home / ".local/share/desk-native"
        self.releases = self.root / "releases"

    def check(self, create=False):
        marker = self.root / ".desk-owned"
        if self.root.is_symlink() or self.releases.is_symlink():
            raise ValueError("refusing redirected native directory")
        if self.root.exists():
            if marker.is_symlink() or not marker.is_file() or marker.read_text() != MARKER:
                raise ValueError("native directory is not owned by desk")
        elif create:
            self.root.mkdir(parents=True)
            marker.write_text(MARKER)
        else:
            raise ValueError("native desk not installed")
        self.releases.mkdir(exist_ok=True)

    def target(self, label):
        path = self.root / label
        if not path.is_symlink():
            if path.exists():
                raise ValueError(f"unexpected path: {path}")
            return None
        value = os.readlink(path)
        if not re.fullmatch(r"releases/[0-9a-f]{20}", value):
            raise ValueError("unexpected release pointer")
        target = self.root / value
        if not target.is_dir() or target.is_symlink():
            raise ValueError("release missing")
        return value

    def link(self, label, value):
        with tempfile.TemporaryDirectory(dir=self.root) as temp:
            stage = Path(temp) / label
            stage.symlink_to(value)
            os.replace(stage, self.root / label)

    def install(self, build, base=BASE):
        files = contents(build, base)
        digest = identity(files)
        self.check(create=True)
        current = self.target("current")
        self.target("previous")
        destination = self.releases / digest
        if destination.exists():
            if destination.is_symlink() or identity({name: destination / name for name in files}) != digest:
                raise ValueError("existing release changed")
        else:
            with tempfile.TemporaryDirectory(dir=self.releases) as temp:
                stage = Path(temp) / "stage"
                stage.mkdir()
                for name, source in files.items():
                    target = stage / name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, target)
                    target.chmod(0o755 if name.startswith(("desk/bin/", "desk/session/")) or name in ("build/dwm","build/desk-panel") else 0o644)
                stage.rename(destination)
        new = "releases/" + digest
        if current and current != new:
            self.link("previous", current)
        self.link("current", new)
        return digest

    def rollback(self):
        self.check()
        current, previous = self.target("current"), self.target("previous")
        if not current or not previous:
            raise ValueError("no previous native release")
        target = self.root / previous
        files = contents(target / "build", target / "desk")
        candidate = target / "desk/bin/desk-dmenu"
        if candidate.is_file():
            files["desk/bin/desk-dmenu"] = candidate
        if identity(files) != Path(previous).name:
            raise ValueError("previous native release changed")
        self.link("current", previous)
        self.link("previous", current)

    def uninstall(self):
        self.check()
        for name in ("current", "previous"):
            self.target(name)
        for name in ("current", "previous"):
            (self.root / name).unlink(missing_ok=True)

def registration_paths(root):
    return [(root / "usr/local/bin/commonworks-desk-login", WRAPPER, 0o755),
            (root / "usr/share/xsessions/commonworks-desk.desktop", ENTRY, 0o644)]

def register(root, remove=False):
    paths = registration_paths(root)
    # Validate both destinations first. Never overwrite a third-party entry.
    for path, content, _ in paths:
        if path.is_symlink() or (path.exists() and (not path.is_file() or path.read_text() != content)):
            raise ValueError(f"refusing unrelated file: {path}")
    if remove:
        for path, _, _ in reversed(paths):
            path.unlink(missing_ok=True)
        return
    for path, content, mode in paths:
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as stream:
                stage = Path(stream.name)
                stream.write(content)
                stream.flush()
                os.fchmod(stream.fileno(), mode)
            try:
                os.link(stage, path)  # no overwrite even if another writer races us
            finally:
                stage.unlink(missing_ok=True)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["install", "rollback", "uninstall", "register", "unregister", "status"])
    parser.add_argument("--build", type=Path)
    args = parser.parse_args()
    try:
        if args.action in ("register", "unregister"):
            if os.geteuid() != 0:
                raise ValueError("use sudo only for register/unregister")
            register(Path("/"), remove=args.action == "unregister")
            print("login entry registered" if args.action == "register" else "login entry removed")
        else:
            if os.geteuid() == 0:
                raise ValueError("run native installation as the ordinary desktop user")
            native = Native(Path.home())
            if args.action == "install":
                if args.build is None:
                    raise ValueError("install requires --build /path/to/dark")
                print("installed", native.install(args.build.resolve()))
            elif args.action == "status":
                native.check()
                print("current:", native.target("current"), "previous:", native.target("previous"))
            else:
                getattr(native, args.action)()
    except (OSError, ValueError) as exc:
        print("desk login:", exc, file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
