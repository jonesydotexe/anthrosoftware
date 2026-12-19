"""Isolated synthetic browser test on a disposable Linux runner."""
import json, os, re, signal, subprocess as sp, tempfile, time
from pathlib import Path

def counters():
    tree = sp.check_output(["xwininfo","-root","-tree"], text=True)
    return {int(i):int(n) for n,i in re.findall(r'CWBatch-(\d+)-done-([0-9]+)',tree)}

def sample():
    rss = ticks = 0
    for path in Path("/proc").glob("[0-9]*/stat"):
        try:
            fields = path.read_text().rsplit(")",1)[1].split()
            if int(fields[3]) in sessions:
                rss += int(fields[21]) * os.sysconf("SC_PAGE_SIZE")
                ticks += int(fields[11])+int(fields[12])
        except (ProcessLookupError,FileNotFoundError,PermissionError):
            continue
    if not rss:
        raise RuntimeError("Browser processes absent")
    return rss, ticks

sessions = {}
with tempfile.TemporaryDirectory() as root:
    try:
        for i in range(4):
            page = Path(root)/f"orders-{i}.html"
            page.write_text(Path(__file__).with_name("task.html").read_text().replace("-done'", f"-done-{i}'"))
            proc = sp.Popen(["google-chrome", "--no-first-run","--no-default-browser-check",
                "--disable-background-networking","--disable-backgrounding-occluded-windows",
                "--disable-renderer-backgrounding","--window-size=580,420",
                f"--window-position={600*(i%2)},{450*(i//2)}",
                f"--user-data-dir={root}/profile{i}",page.as_uri()],start_new_session=True)
            sessions[proc.pid] = proc
        for _ in range(45):
            base = counters()
            if len(base)==4:
                break
            time.sleep(1)
        else:
            raise RuntimeError(f"Missing browser titles: {base}")
        last = base
        start = time.monotonic()
        peak, initial = sample()
        for tick in range(60):
            time.sleep(1)
            rss, cpu = sample()
            peak = max(peak,rss)
            if tick%10==9:
                current = counters()
                if any(current.get(i,0)<=last[i] for i in range(4)):
                    raise RuntimeError(f"Stall {last} -> {current}")
                last = current
        elapsed = time.monotonic()-start
        print("CW_RESULT",json.dumps(dict(mode="host-chrome",seconds=round(elapsed,2),
            batches=[last[i]-base[i] for i in range(4)],max_sum_rss_MB=round(peak/1e6,1),
            mean_cores=round((cpu-initial)/os.sysconf("SC_CLK_TCK")/elapsed,3))))
    finally:
        for pid, proc in sessions.items():
            if proc.poll() is None:
                os.killpg(pid,signal.SIGTERM)
        for proc in sessions.values():
            proc.wait(timeout=15)
