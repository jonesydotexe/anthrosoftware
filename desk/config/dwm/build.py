"""Build a custom dwm 6.5 from an independently obtained upstream source tree."""
import argparse
import json
import re
import shutil
import subprocess
from sidepanel import apply
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]

def render(css, template, theme):
    blocks = re.findall(r":root(\.light)?\s*\{([^}]+)\}", css)
    values = {}
    for selector, body in blocks:
        if not selector or theme == "light":
            values.update(dict(re.findall(r"--([\w-]+)\s*:\s*(#[0-9a-fA-F]{6})(?:;|$)", body)))
    for token, key in {"BG": "bg", "FG": "fg", "BORDER": "border", "ACCENT": "purpose"}.items():
        if key not in values:
            raise ValueError(f"missing canonical mytho token: {key}")
        template = template.replace("@" + token + "@", values[key])
    return template

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--theme", choices=["dark", "light"], default="dark")
    args = parser.parse_args()
    source = args.source.resolve()
    dest = args.output.resolve()
    if dest == source or source in dest.parents:
        parser.error("output must be outside the source tree")
    if dest.exists():
        parser.error("output must not exist")
    if not re.search(r"^VERSION\s*=\s*6\.5\s*$", (source / "config.mk").read_text(), re.M):
        parser.error("source must be dwm 6.5")
    if not (source / "LICENSE").is_file():
        parser.error("upstream licence is missing")
    css = (ROOT / "mytho/design/core/parameters.css").read_text()
    domains = json.loads((ROOT / "core/taxonomy.json").read_text())["domains"]
    accent = next(d["color"] for d in domains if d["product"] == "desk")
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", accent):
        raise ValueError("invalid canonical desk accent")
    header = render(css, (HERE / "config.h.in").read_text(), args.theme).replace("@DESK@", accent)
    shutil.copytree(source, dest, ignore=shutil.ignore_patterns(".git", "*.o", "dwm"))
    (dest / "config.h").write_text(header)
    dwm = dest / "dwm.c"
    dwm.write_text(apply(dwm.read_text()))
    subprocess.run(["make", "-C", str(dest)], check=True)
    panel = dest / "desk-panel.c"
    panel.write_text(render(css, (HERE / "panel.c.in").read_text(), args.theme).replace("@DESK@", accent))
    (dest / "desk-colors").write_text(render(css, "@BG@ @FG@", args.theme) + "\n")
    flags = subprocess.check_output(["pkg-config", "--cflags", "--libs", "xft", "x11"], text=True).split()
    subprocess.run(["cc", "-std=c99", "-O2", "-Wall", "-Wextra", str(panel), "-o", str(dest / "desk-panel"), *flags], check=True)
    print(dest / "dwm")

if __name__ == "__main__":
    main()
