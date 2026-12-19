"""Bounded idle or active XFCE test. Run with a local pilot image and 1..4 sessions."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

def pod(*args):
    return subprocess.check_output(["podman", *args], text=True, timeout=60).strip()

def available():
    return int(next(l.split()[1] for l in Path("/proc/meminfo").read_text().splitlines()
                    if l.startswith("MemAvailable:"))) * 1024

def sample(group):
    cpu = dict(line.split() for line in (group / "cpu.stat").read_text().splitlines())
    return int(cpu["usage_usec"]), int((group / "memory.current").read_text())

if os.getuid() == 0 or pod("info", "--format", "{{.Host.Security.Rootless}}:{{.Host.CgroupsVersion}}") != "true:v2":
    sys.exit("Requires rootless Podman and cgroup v2")
active = sys.argv[3:] == ["active"]
if not active and len(sys.argv) != 3:
    sys.exit("Usage: bench.py IMAGE COUNT [active]")
image, count = sys.argv[1:3]

def progress():
    return [int(pod("exec", cid, "cat", "/tmp/cw-count")) for cid in ids]
if count not in ("1", "2", "3", "4") or image.startswith("-"):
    sys.exit("Expected local image and session count 1..4")
ids, groups, startup = [], [], []
print("Available MB before launch", available() // 1000000, flush=True)
try:
    for _ in range(int(count)):
        if available() < 3000000000:
            sys.exit("Insufficient available memory for next pilot")
        start = time.monotonic()
        cid = pod("run", "-d", "--init", "--pull=never", "--network=none", "--cap-drop=all",
                  *(["--cap-add=SYS_CHROOT"] if active else []),
                  "--security-opt=no-new-privileges", "--memory=2000000000",
                  "--memory-swap=2000000000", "--cpus=1", "--pids-limit=256",
                  "--log-driver=k8s-file", "-e", "CW_BENCH=1", "-e", f"CW_ACTIVE={int(active)}", "--shm-size=256m", image)
        ids.append(cid)
        while subprocess.run(["podman", "exec", cid, "test", "-f", "/tmp/cw-ready"], timeout=10).returncode:
            if time.monotonic()-start > 50 or pod("inspect", "-f", "{{.State.Running}}", cid) != "true":
                subprocess.run(["podman","logs","--tail","100",cid])
                subprocess.run(["podman","top",cid])
                raise RuntimeError("XFCE readiness failed")
            time.sleep(1)
        startup.append(round(time.monotonic()-start, 2))
        pid = int(pod("inspect", "-f", "{{.State.Pid}}", cid))
        path = Path(f"/proc/{pid}/cgroup").read_text().strip().split("0::")[-1]
        if cid not in path:
            raise RuntimeError("Unverified container cgroup")
        group = Path("/sys/fs/cgroup") / path.lstrip("/")
        if int((group/"memory.max").read_text()) > 2000000000:
            raise RuntimeError("Memory limit absent")
        groups.append(group)
    def frames():
        return [int(pod("exec", cid, "cat", "/tmp/cw-frames")) for cid in ids] if active else []
    def verify():
        for cid in ids:
            if active:
                subprocess.run(["podman","exec",cid,"python3","/opt/check.py"],check=True,timeout=10)
    verify()
    if active:
        subprocess.run([sys.executable, str(Path(__file__).with_name("viewer-test.py")), ids[0]], check=True, timeout=50)
        from private_demo import demo
        demo(ids[0], lambda: sample(groups[0]), os.environ.get("CW_DEMO")=="1")
    first_frames = previous_frames = frames()
    duration = int(os.environ.get("CW_SAMPLES","60"))
    if duration not in (60, 180, 300):
        raise ValueError("Expected 60, 180 or 300 samples")
    start = time.monotonic()
    baseline = last = progress() if active else []
    initial = [sample(g)[0] for g in groups]
    totals = []
    for tick in range(duration if active else 15):
        time.sleep(1)
        readings = [sample(g) for g in groups]
        totals.append(sum(mem for cpu, mem in readings))
        if active and tick % 10 == 9:
            current = progress()
            if any(a <= b for a,b in zip(current,last)):
                raise RuntimeError(f"Browser stalled: {last} -> {current}")
            updates = frames()
            if any(a <= b for a,b in zip(updates,previous_frames)):
                raise RuntimeError("Display stalled")
            previous_frames = updates
            last = current
    elapsed = time.monotonic()-start
    verify()
    delivered = [end-begin for end,begin in zip(frames(),first_frames)]
    if active and min(delivered) < duration//2:
        raise RuntimeError(f"Insufficient frame updates: {delivered}")
    for cid in ids:
        pod("exec", cid, "test", "-f", "/tmp/cw-ready")
    print("CW_RESULT", json.dumps(dict(changed_frames=delivered, mode="active" if active else "idle",
        batches=[a-b for a,b in zip(last,baseline)], sessions=len(ids), startup_seconds=startup,
        sample_seconds=round(elapsed,2), max_sampled_total_MB=round(max(totals)/1e6,1),
        avg_total_cores=round(sum(r[0]-a for r,a in zip(readings,initial))/1e6/elapsed,3),
        available_after_MB=available()//1000000)))
finally:
    if ids:
        pod("rm", "-f", "-t", "1", *ids)
