#!/usr/bin/env python3
"""On-demand XDG application discovery and fuzzy search."""
import configparser
import os
from pathlib import Path
import shutil
import subprocess
import sys

def discover():
    roots = [os.environ.get("XDG_DATA_HOME") or str(Path.home()/".local/share")]
    roots += (os.environ.get("XDG_DATA_DIRS") or "/usr/local/share:/usr/share").split(":")
    seen = set()
    for root in roots:
        if not root:
            continue
        directory = Path(root)/"applications"
        for path in sorted(directory.rglob("*.desktop")):
            ident = str(path.relative_to(directory)).replace("/", "-")
            if ident in seen:
                continue
            seen.add(ident)
            cfg = configparser.ConfigParser(interpolation=None, strict=False)
            try:
                cfg.read(path, encoding="utf-8")
                entry = cfg["Desktop Entry"]
                if entry.get("Type") != "Application" or any(entry.getboolean(k, False) for k in ("Hidden","NoDisplay")):
                    continue
                if (entry.get("OnlyShowIn") and "desk" not in entry["OnlyShowIn"].split(";")) or "desk" in entry.get("NotShowIn","").split(";"):
                    continue
                if entry.get("TryExec") and not shutil.which(entry["TryExec"]):
                    continue
                name = entry["Name"].replace("\n"," ")
                yield name, ident, entry.get("Comment","")
            except (OSError, UnicodeError, KeyError, ValueError, configparser.Error):
                continue

def score(query, value):
    query, value = query.casefold(), value.casefold()
    if not query:
        return 0
    if query == value:
        return 300
    if value.startswith(query):
        return 200
    if query in value:
        return 100
    pos = 0
    for char in query:
        pos = value.find(char, pos)
        if pos < 0:
            return -1
        pos += 1
    return max(1, 80-pos)

def main():
    query = " ".join(sys.argv[1:])
    rows = sorted(((score(query, name), name, ident) for name, ident, _ in discover()), key=lambda r: (-r[0], r[1].casefold(), r[2]))
    choices = {f"{name}  [{ident}]": ident for rank,name,ident in rows if rank >= 0}
    if not choices:
        return 0
    result = subprocess.run([shutil.which("desk-dmenu") or "dmenu","-i","-l","12","-p","desk","-nb",os.environ.get("DESK_BG","#101010"),"-nf",os.environ.get("DESK_FG","#dedede"),"-sb",os.environ.get("DESK_FG","#dedede"),"-sf",os.environ.get("DESK_BG","#101010")], input="\n".join(choices)+"\n", text=True, stdout=subprocess.PIPE)
    if result.returncode:
        return 0
    ident = choices.get(result.stdout.rstrip("\n"))
    if not ident:
        return 1
    return subprocess.call(["gtk-launch", ident])

if __name__ == "__main__":
    sys.exit(main())
