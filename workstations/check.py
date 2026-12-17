"""Sample renderer restrictions without reading page data."""
from pathlib import Path

def status(path):
    return dict(line.split(":", 1) for line in (path/"status").read_text().splitlines())

baseline = int(status(Path("/proc/self"))["Seccomp_filters"])
for path in Path("/proc").glob("[0-9]*"):
    try:
        args = (path/"cmdline").read_bytes().split(b"\0")
        if b"--type=renderer" in args:
            info=status(path)
            print(args[0], baseline, *(info[k] for k in ["CapEff","NoNewPrivs","Seccomp","Seccomp_filters"]))
        if b"--type=renderer" not in args or not args[0].endswith(b"/chromium"):
            continue
        info = status(path)
        if (int(info["CapEff"],16)==0 and int(info["NoNewPrivs"])==1
                and int(info["Seccomp"])==2 and int(info["Seccomp_filters"])>baseline):
            break
    except (FileNotFoundError, ProcessLookupError, PermissionError):
        continue
else:
    raise RuntimeError("No restricted Chromium renderer observed")
