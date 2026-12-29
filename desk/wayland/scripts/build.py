#!/usr/bin/env python3
"""Generate runtime data from the checked-out canonical sources, never edit them."""
import argparse
import json
import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[1]

def require(condition):
    if not condition:
        raise ValueError("canonical taxonomy invariant violated")


def build(dest, theme):
    taxonomy = json.loads((ROOT / "core/taxonomy.json").read_text())
    domains = taxonomy["domains"]
    require(len(domains) == 5)
    names, apps, ops = set(), set(), set()
    for domain in domains:
        name = domain["name"]
        require(name not in names and re.fullmatch("[a-z]+", name))
        names.add(name)
        require(re.fullmatch("#[0-9a-fA-F]{6}", domain["color"]))
        require(len(domain["categories"]) == 5)
        for app in domain["categories"]:
            require(app["name"] not in apps and re.fullmatch("[a-z]+", app["name"]))
            apps.add(app["name"])
            require(len(app["operations"]) == 5)
            for op in app["operations"]:
                require(op not in ops and re.fullmatch("[a-z]+", op))
                ops.add(op)
    require(len(apps) == 25 and len(ops) == 125)
    css = (ROOT / "mytho/design/core/parameters.css").read_text()
    tokens = {}
    for selector, body in re.findall(r":root(\.light)?\s*\{([^}]+)\}", css):
        if not selector or theme == "light":
            tokens.update(dict(re.findall(r"--([\w-]+)\s*:\s*(#[0-9a-fA-F]{6})(?=;|$)", body)))
    palette = {key: tokens[key] for key in ("bg", "fg", "muted", "border")}
    palette["accent"] = next(d["color"] for d in domains if d["product"] == "desk")
    dest.mkdir(exist_ok=True)
    if any(dest.iterdir()):
        raise ValueError("build destination must be empty")
    (dest / "registry.js").write_text(".pragma library\nvar domains = " + json.dumps(domains, ensure_ascii=True) + "\nvar theme = " + json.dumps(palette) + "\n")
    lua = (HERE / "config/hyprland.lua.in").read_text()
    for key, value in palette.items():
        lua = lua.replace("@" + key.upper() + "@", value[1:])
    (dest / "hyprland.lua").write_text(lua)
    for name in ("shell.qml", "start.sh", "dock.sh"):
        shutil.copyfile(HERE / "config" / name, dest / name)
    (dest / ".desk-wayland-owned").write_text("anthrosoftware-desk-wayland-v1\n")
    (dest / "theme").write_text(theme + "\n")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dest", type=Path)
    parser.add_argument("--theme", choices=["dark", "light"], default="dark")
    args = parser.parse_args()
    build(args.dest, args.theme)
