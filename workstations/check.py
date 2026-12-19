"""Sample renderer restrictions without reading page data."""
from pathlib import Path

def status(path):
    return dict(line.split(":", 1) for line in (path/"status").read_text().splitlines())

baseline = int(status(Path("/proc/self"))["Seccomp_filters"])
for path in Path("/proc").glob("[0-9]*"):
    try:
        args = (path/"cmdline").read_bytes().replace(b"\0",b" ").split()
        if not args: continue
        if status(path)["Name"].strip() != "chromium" and b"chromium" not in args[0]:
            continue
        info = status(path)
        renderer = b"--type=renderer" in args
        print("renderer",renderer,baseline,*(info[k] for k in ["CapEff","NoNewPrivs","Seccomp","Seccomp_filters"]))
        if (renderer and int(info["CapEff"],16)==0 and int(info["NoNewPrivs"])==1
                and int(info["Seccomp"])==2 and int(info["Seccomp_filters"])>baseline):
            break
    except (FileNotFoundError, ProcessLookupError, PermissionError):
        continue
else:
    raise RuntimeError("No restricted Chromium renderer observed")
