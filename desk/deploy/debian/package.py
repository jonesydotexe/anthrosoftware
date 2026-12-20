"""Create a trial archive from the tested, independent dark and light builds."""
import argparse
import hashlib
import shutil
import tarfile
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]

README = """desk — Debian 13 amd64 experimental build

This archive includes the independently compiled dark and light dwm/panel binaries,
the fuzzy dmenu launcher, runtime scripts, and upstream source and licences. No system desktop is changed.

From this extracted directory on a Debian 13 x86-64 machine, run:

  sh desk/deploy/debian/install.sh --install
  sh desk/session/nested.sh --wm "$PWD/build/dark/dwm" --panel --terminal

Use build/light/dwm instead for the light variant.
Optional: sh desk/deploy/debian/install.sh --effects
Optional: sh desk/deploy/debian/install.sh --apps\nOptional: sh desk/deploy/debian/install.sh --utilities\nPreview utility dependencies with sh desk/deploy/debian/utilities.sh --check

Inside desk: Super+Space launches applications, Super+Enter opens a terminal,
Super+Shift+Space floats the focused window, Super+Q closes it. The sidebar has
mouse controls. Super+E opens Files, Super+Shift+E opens the editor,\nSuper+Shift+B opens the browser. Print Screen captures the display;\nShift+Print and Alt+Print capture a region or focused window (scrot required).\nSystem > Utilities provides pointer access. Screenshots stay local. Use deskctl profile enhanced or deskctl effects all off to toggle
the compositor. Exit desk via the sidebar, or close the nested window.

This is a headless-tested alpha. To register a separate X11 login choice alongside XFCE:
  python3 desk/deploy/debian/login.py install --build build/dark
  sudo python3 desk/deploy/debian/login.py register
  python3 desk/deploy/debian/doctor.py
Select Desk (experimental) at the login screen; keep XFCE installed.
Use desk/validation/virtualbox.md to capture actual guest acceptance results.
Do not make it your default login desktop yet.
See desk/validation.md for limitations and physical-device acceptance tests.
Original CommonWorks code licensing is unresolved; upstream LICENSE is preserved.
"""

def bundle(dark, light, output):
    for src in (dark, light):
        for name in ("dwm", "desk-panel", "desk-colors", "LICENSE", "dwm.c", "config.h", "desk-panel.c",
                     "desk-dmenu", "desk-dmenu.LICENSE", "desk-dmenu-source/sources.toml",
                     "desk-dmenu-source/dmenu-5.3.tar.gz", "desk-dmenu-source/fuzzy.diff"):
            if not (src / name).is_file():
                raise ValueError(f"incomplete build: {src / name}")
    if output.exists():
        raise ValueError("output archive already exists")
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp) / "desk-alpha"
        root.mkdir()
        shutil.copytree(ROOT / "desk", root / "desk",
                        ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "build"))
        for name in ("mytho/design/core/parameters.css", "core/taxonomy.json"):
            dst = root / name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, dst)
        for theme, src in (("dark", dark), ("light", light)):
            shutil.copytree(src, root / "build" / theme,
                            ignore=shutil.ignore_patterns("*.o", ".git", "__pycache__"))
        (root / "readme.txt").write_text(README)
        with tarfile.open(output, "x:gz") as archive:
            archive.add(root, arcname=root.name)
    check = hashlib.sha256(output.read_bytes()).hexdigest()
    output.with_name(output.name + ".sha256").write_text(f"{check}  {output.name}\n")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("dark", type=Path)
    p.add_argument("light", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    bundle(args.dark.resolve(), args.light.resolve(), args.output.resolve())
