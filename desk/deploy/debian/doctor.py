#!/usr/bin/env python3
"""Read-only readiness report for the experimental Desk native X11 session."""
import argparse
import json
import os
import platform
import re
import shutil
import stat
import subprocess
import sys
from pathlib import Path

from login import BASE, MARKER, Native, contents, identity, registration_paths

REQUIRED = ("python3", "xdpyinfo", "xprop", "xsetroot", "xrandr", "xterm",
            "dmenu", "dmenu_run", "dmenu_path", "xmessage")

def command(*args):
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=4)
        return result.stdout if result.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired):
        return None

def amd64_elf(path):
    with path.open("rb") as handle:
        header = handle.read(20)
    return (len(header) == 20 and header[:4] == b"\x7fELF"
            and header[4:6] == b"\x02\x01" and header[18:20] == b"\x3e\x00")

def release_files(target):
    files = contents(target / "build", target / "desk")
    candidate = target / "desk/bin/desk-dmenu"
    if candidate.is_file():
        if not os.access(candidate, os.X_OK) or not amd64_elf(candidate):
            raise ValueError("installed desk-dmenu is not an executable amd64 ELF")
        files["desk/bin/desk-dmenu"] = candidate
    if any(path.is_symlink() or not path.is_file() for path in files.values()):
        raise ValueError("release contains a missing or redirected file")
    return files

def check_build(build):
    files = contents(build, BASE)
    for name in ("dwm", "desk-panel", "desk-dmenu"):
        path = build / name
        if name == "desk-dmenu" and not path.exists():
            continue
        if not amd64_elf(path):
            raise ValueError(f"{name} is not a little-endian amd64 ELF binary")
    return identity(files)

def check_installed(home):
    native = Native(home)
    marker = native.root / ".desk-owned"
    if native.root.is_symlink() or native.releases.is_symlink() or marker.is_symlink():
        raise ValueError("native directory is redirected")
    if not marker.is_file() or marker.read_text() != MARKER:
        raise ValueError("no managed native installation")
    current = native.target("current")
    if current is None:
        raise ValueError("no active native release")
    target = native.root / current
    files = release_files(target)
    for name, path in files.items():
        if name.startswith(("desk/bin/", "desk/session/")) and not os.access(path, os.X_OK):
            raise ValueError(f"runtime file is not executable: {name}")
    digest = identity(files)
    if digest != Path(current).name:
        raise ValueError("active release checksum does not match its identity")
    # Verify the actual installed binaries, without invoking them.
    for name in ("dwm", "desk-panel"):
        if not amd64_elf(target / "build" / name):
            raise ValueError(f"{name} is not a little-endian amd64 ELF binary")
    return digest

def check_registration(root):
    for path, expected, mode in registration_paths(root):
        if path.is_symlink() or not path.is_file() or path.read_text() != expected:
            raise ValueError(f"missing or unexpected registration: {path.name}")
        info = path.stat()
        if stat.S_IMODE(info.st_mode) != mode or (root == Path("/") and info.st_uid != 0):
            raise ValueError(f"unexpected ownership or permissions: {path.name}")

def inspect(home, root=Path("/"), build=None, display=True):
    checks = []
    def add(name, state, detail):
        checks.append({"check": name, "state": state, "detail": detail})
    try:
        release = (root / "etc/os-release").read_text()
    except OSError:
        release = ""
    if re.search(r'^ID="?debian"?$', release, re.M) and re.search(r'^VERSION_ID="?13"?$', release, re.M):
        add("distribution", "pass", "Debian 13")
    else:
        add("distribution", "warn", "reference platform is Debian 13")
    add("architecture", "pass" if platform.machine() == "x86_64" else "fail", platform.machine())
    missing = [name for name in REQUIRED if not shutil.which(name)]
    add("required commands", "fail" if missing else "pass",
        "missing: " + ", ".join(missing) if missing else "all present")
    for name in ("picom", "gtk-launch", "pcmanfm", "nnn", "firefox-esr"):
        add(name, "pass" if shutil.which(name) else "warn",
            "available" if shutil.which(name) else "optional utility not installed")
    try:
        if build is not None:
            digest = check_build(build)
            add("candidate build", "pass", f"source digest {digest}; executable format checked")
        else:
            digest = check_installed(home)
            add("native release", "pass", f"active release {digest}; checksum matched")
            check_registration(root)
            add("login registration", "pass", "entry and wrapper match expected contents and modes")
    except (OSError, ValueError) as exc:
        add("native setup", "fail", str(exc))
    xfce = root / "usr/share/xsessions/xfce.desktop"
    add("XFCE fallback", "pass" if xfce.is_file() else "warn",
        "XFCE session entry present" if xfce.is_file() else "XFCE entry not found; verify a recovery session exists")
    manager = root / "etc/X11/default-display-manager"
    try:
        name = Path(manager.read_text().strip()).name
    except OSError:
        name = ""
    add("display manager", "pass" if name else "warn", name or "no configured display manager detected")
    if display and root == Path("/") and os.environ.get("DISPLAY"):
        info = command("xdpyinfo")
        if info is None:
            add("current X display", "warn", "not reachable; check Xauthority or run from XFCE")
        else:
            geometry = re.search(r"dimensions:\s*(\d+)x(\d+) pixels", info)
            monitors = command("xrandr", "--listactivemonitors") or ""
            match = re.search(r"^Monitors:\s*(\d+)\s*$", monitors, re.M)
            supported = (geometry and match and int(match[1]) == 1
                         and int(geometry[1]) >= 640 and int(geometry[2]) >= 540)
            add("current X display", "pass", "authenticated X11 display reachable")
            add("native sidebar", "pass" if supported else "warn",
                "single supported display" if supported else "panel disabled if multiple or undersized displays")
    else:
        add("current X display", "warn", "not probed (no DISPLAY or requested offline)")
    return {"ready": not any(item["state"] == "fail" for item in checks),
            "checks": checks, "scope": "static readiness only; does not test login, rendering or hardware"}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path, help="check an extracted candidate before installation")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--offline", action="store_true", help="do not query the current X display")
    args = parser.parse_args()
    if os.geteuid() == 0:
        print("run desk doctor as the ordinary desktop user, not sudo", file=sys.stderr)
        return 1
    result = inspect(Path.home(), build=args.build, display=not args.offline)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        for item in result["checks"]:
            print(f"{item['state'].upper():4}  {item['check']}: {item['detail']}")
        print("READY FOR MANUAL TEST" if result["ready"] else "BLOCKED — address failures first")
        print(result["scope"])
    return 0 if result["ready"] else 1

if __name__ == "__main__":
    sys.exit(main())
