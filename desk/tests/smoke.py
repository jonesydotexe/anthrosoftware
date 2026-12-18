"""Run under xvfb-run with no existing WM, optionally with --custom and --effects."""
import argparse
import json
import os
import select
import subprocess
import sys
import time
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]

def run(*argv, env=None):
    return subprocess.check_output(argv, text=True, env=env, timeout=10).strip()

def wait_for(fn, timeout=10):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        try:
            result = fn()
            if result:
                return result
        except subprocess.CalledProcessError:
            pass
        time.sleep(.15)
    raise AssertionError("condition not reached")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--wm", default="dwm")
    p.add_argument("--custom", action="store_true")
    p.add_argument("--effects", action="store_true")
    p.add_argument("--panel", action="store_true")
    p.add_argument("--login", action="store_true")
    p.add_argument("--fuzzy", action="store_true", help="exercise bundled picker with real typing")
    p.add_argument("--xdg-launcher", action="store_true", help="exercise real desktop entries with gtk-launch")
    args = p.parse_args()
    import tempfile
    with tempfile.TemporaryDirectory() as prefs:
        local = os.environ | {"DESK_CONFIG_HOME": prefs}
        if args.custom:
            # A probe records the DISPLAY used by an actual launched executable.
            probe_dir = Path(prefs) / "probe-bin"
            probe_dir.mkdir()
            selection = probe_dir / "desk-dmenu"
            if not args.fuzzy:
                selection.write_text("#!/bin/sh\ncat >/dev/null\nprintf 'desk-probe-zz\\n'\n")
                selection.chmod(0o755)
            executable = probe_dir / "desk-probe-zz"
            executable.write_text('#!/bin/sh\nprintf "%s\\n" "$DISPLAY" >> "$DESK_PROBE_FILE"\n')
            executable.chmod(0o755)
            probe_file = Path(prefs) / "launches"
            local |= {"PATH": os.environ["PATH"] if args.xdg_launcher else str(probe_dir) + os.pathsep + os.environ["PATH"],
                      "DESK_PROFILE": "standard" if args.xdg_launcher else "minimal",
                      "DESK_PROBE_FILE": str(probe_file), "XDG_CACHE_HOME": str(Path(prefs) / "cache")}
            Path(local["XDG_CACHE_HOME"]).mkdir()
            if args.xdg_launcher:
                local["XDG_DATA_HOME"] = str(Path(prefs) / "data")
                desktop = Path(local["XDG_DATA_HOME"]) / "applications" / "desk-probe-zz.desktop"
                desktop.parent.mkdir(parents=True)
                desktop.write_text(f"[Desktop Entry]\nType=Application\nName=Desk Probe Zulu Zulu\nExec={executable}\nTerminal=false\n")

        command = ["/usr/local/bin/commonworks-desk-login"] if args.login else [sys.executable, str(BASE / "deskctl.py"), "start", "--wm", args.wm, "--terminal"] + (["--panel"] if args.panel else [])
        proc = subprocess.Popen(command, env=local,
                                stdout=subprocess.PIPE, text=True)
        try:
            assert select.select([proc.stdout], [], [], 15)[0], "no session readiness"
            line = proc.stdout.readline()
            assert line.startswith("desk ready; control socket:"), line
            local["DESK_SOCKET"] = line.split(": ", 1)[1].strip()
            def ctl(*command):
                reply = json.loads(run(sys.executable, str(BASE / "deskctl.py"), *command, env=local))
                assert reply["ok"], reply
                return reply
            assert not ctl("status")["compositor_running"]
            baseline = ctl("measure")["measurement"]
            assert baseline["total_pss_kib"] > 0
            print("baseline measurement:", json.dumps(baseline))
            wait_for(lambda: run("xdotool", "search", "--class", "XTerm"))
            if args.panel:
                wait_for(lambda: run("xdotool", "search", "--name", "^desk-panel$"))
                run("xdotool", "mousemove", "50", "70", "click", "1")
                wait_for(lambda: len(run("xdotool", "search", "--class", "XTerm").splitlines()) >= 2)
            if args.custom:
                def choose():
                    if args.fuzzy:
                        wait_for(lambda: run("xdotool", "search", "--onlyvisible", "--class", "^dmenu$"))
                        time.sleep(.25)
                        run("xdotool", "type", "--delay", "70", "dskprbzz")
                        run("xdotool", "key", "Return")
                run("xdotool", "key", "super+space")
                choose()
                wait_for(lambda: probe_file.exists() and len(probe_file.read_text().splitlines()) == 1)
                assert probe_file.read_text().strip() == local["DISPLAY"]
                if args.panel:
                    run("xdotool", "mousemove", "50", "30", "click", "1")
                    choose()
                    wait_for(lambda: len(probe_file.read_text().splitlines()) == 2)
                    assert all(line == local["DISPLAY"] for line in probe_file.read_text().splitlines())
                if args.fuzzy:
                    count = len(probe_file.read_text().splitlines())
                    run("xdotool", "key", "super+space")
                    wait_for(lambda: run("xdotool", "search", "--onlyvisible", "--class", "^dmenu$"))
                    run("xdotool", "key", "Escape")
                    wait_for(lambda: subprocess.run(
                        ["xdotool", "search", "--onlyvisible", "--class", "^dmenu$"],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 1)
                    assert len(probe_file.read_text().splitlines()) == count
                before = len(run("xdotool", "search", "--class", "XTerm").splitlines())
                run("xdotool", "key", "super+Return")
                wait_for(lambda: len(run("xdotool", "search", "--class", "XTerm").splitlines()) > before)
                run("xdotool", "key", "super+shift+space")
                time.sleep(.25)
                window = run("xdotool", "getactivewindow")
                run("xdotool", "key", "super+Right")
                time.sleep(.25)
                geometry = run("xdotool", "getwindowgeometry", "--shell", window)
                run("xdotool", "key", "super+shift+space")
                time.sleep(.25)
                run("xdotool", "key", "super+shift+space")
                time.sleep(.25)
                assert run("xdotool", "getwindowgeometry", "--shell", window) == geometry
                if args.panel:
                    run("xdotool", "mousemove", "50", "312", "click", "1")
                    time.sleep(.25)
                    assert run("xdotool", "getwindowgeometry", "--shell", window) != geometry
                    run("xdotool", "mousemove", "50", "312", "click", "1")
                    time.sleep(.25)
                    assert run("xdotool", "getwindowgeometry", "--shell", window) == geometry
            if args.effects:
                assert ctl("effects", "corners", "on")["compositor_running"]
                assert ctl("effects", "shadows", "on")["compositor_running"]
                assert ctl("effects", "animations", "on")["compositor_running"]
                print("enhanced measurement:", json.dumps(ctl("measure")["measurement"]))
                assert not ctl("effects", "all", "off")["compositor_running"]
            ctl("exit")
            assert proc.wait(timeout=10) == 0
            print("X11 smoke passed")
        finally:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=10)
            proc.stdout.close()

if __name__ == "__main__":
    main()
