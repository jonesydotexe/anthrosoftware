"""Independent effect flags. Picom is optional and owned only by this session."""
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

FLAGS = ("corners", "shadows", "animations")
PROFILES = {"minimal": (False, False, False), "standard": (False, False, False),
            "enhanced": (True, True, True)}
DEFAULT = dict.fromkeys(FLAGS, False)


def load(path):
    if not path.exists():
        return DEFAULT.copy()
    value = json.loads(path.read_text())
    if not isinstance(value, dict) or set(value) != set(FLAGS):
        raise ValueError("invalid effect settings")
    if any(type(value[k]) is not bool for k in FLAGS):
        raise ValueError("effect settings must be booleans")
    return value


def save(path, state):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
        temp = Path(f.name)
        try:
            json.dump(state, f, sort_keys=True)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
            os.replace(temp, path)
        finally:
            temp.unlink(missing_ok=True)


def configure(state):
    radius = 6 if state["corners"] else 0
    shadow = str(state["shadows"]).lower()
    animation = ""
    if state["animations"]:
        animation = """
    animations = (
      { triggers = ["open"]; preset = "appear"; scale = 0.98; duration = 0.10; },
      { triggers = ["close"]; preset = "disappear"; scale = 0.98; duration = 0.08; }
    );
"""
    return f"""backend = "xrender";
vsync = false;
unredir-if-possible = true;
shadow-radius = 12;
shadow-opacity = 0.15;
shadow-offset-x = -8;
shadow-offset-y = -8;
rules = (
  {{ corner-radius = 0; shadow = false; }},
  {{
    match = "!fullscreen && !override_redirect && (window_type = 'normal' || window_type = 'dialog')";
    corner-radius = {radius};
    shadow = {shadow};
    {animation}
  }},
  {{ match = "fullscreen || override_redirect || wmwin"; corner-radius = 0; shadow = false; }}
);
"""


def changed(state, request):
    parts = request.split()
    if len(parts) == 2 and parts[0] == "profile" and parts[1] in PROFILES:
        return dict(zip(FLAGS, PROFILES[parts[1]]))
    if len(parts) != 3 or parts[0] != "effects" or parts[1] not in (*FLAGS, "all") or parts[2] not in ("on", "off"):
        raise ValueError("use effects {corners|shadows|animations|all} {on|off} or profile {minimal|standard|enhanced}")
    keys = FLAGS if parts[1] == "all" else (parts[1],)
    return state | dict.fromkeys(keys, parts[2] == "on")


def stop(proc):
    if proc is not None and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


class Effects:
    def __init__(self, path, runtime, env):
        self.path, self.runtime, self.env = path, runtime, env
        self.state, self.proc, self.error = load(path), None, None

    def apply(self, new, persist=True):
        # Validate before stopping any running compositor.
        if any(new.values()):
            version = subprocess.run(["picom", "--version"], env=self.env, check=True,
                                     capture_output=True, text=True, timeout=3).stdout
            match = re.search(r"\b(?:v)?(\d+)\.\d+", version)
            if not match or int(match.group(1)) < 12:
                raise RuntimeError("picom 12 or newer required")
        config = self.runtime / "picom.conf"
        config.write_text(configure(new))
        stop(self.proc)
        self.proc = None
        if any(new.values()):
            import time
            self.proc = subprocess.Popen(["picom", "--config", str(config)], env=self.env)
            time.sleep(0.4)
            if self.proc.poll() is not None:
                self.error = "picom exited; desktop remains usable"
                raise RuntimeError(self.error)
        try:
            if persist:
                save(self.path, new)
        except Exception:
            stop(self.proc)
            self.proc = None
            self.error = "could not save effect preferences"
            raise
        self.state, self.error = new, None

    def status(self):
        running = self.proc is not None and self.proc.poll() is None
        return {"requested": self.state, "compositor_running": running,
                "error": self.error or ("compositor stopped" if any(self.state.values()) and not running else None)}

    def close(self):
        stop(self.proc)
