"""Sample managed desk processes only, using Linux procfs."""
import os
import time
from pathlib import Path

def snapshot(pids):
    result = {}
    for name, pid in pids.items():
        path = Path("/proc") / str(pid)
        stat = (path / "stat").read_text().rsplit(")", 1)[1].split()
        cpu = int(stat[11]) + int(stat[12])
        start = int(stat[19])
        pss = next(int(row.split()[1]) for row in (path / "smaps_rollup").read_text().splitlines()
                   if row.startswith("Pss:"))
        result[name] = (start, cpu, pss)
    return result

def measure(pids, seconds=2):
    first = snapshot(pids)
    start = time.monotonic()
    time.sleep(seconds)
    second = snapshot(pids)
    elapsed = time.monotonic() - start
    if any(first[k][0] != second[k][0] for k in first):
        raise ValueError("process identity changed during sample")
    hz = os.sysconf("SC_CLK_TCK")
    rows = {name: {"pss_kib": second[name][2],
                   "cpu_percent_one_core": round(100 * (second[name][1] - first[name][1]) / hz / elapsed, 2)}
            for name in pids}
    return {"sample_seconds": round(elapsed, 2), "processes": rows,
            "total_pss_kib": sum(v["pss_kib"] for v in rows.values()),
            "total_cpu_percent_one_core": round(sum(v["cpu_percent_one_core"] for v in rows.values()), 2),
            "excludes": ["X server", "user applications", "OS services"]}
