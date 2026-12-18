#!/usr/bin/env python3
"""Manage an opt-in desktop session. Never kill or replace an external WM."""
import argparse
import json
import os
import random
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from effects import Effects, changed, stop
from measure import measure

BASE = Path(__file__).resolve().parent


def commands(*names):
    missing = [n for n in names if shutil.which(n) is None]
    if missing:
        raise RuntimeError("missing commands: " + ", ".join(missing))


def signal_exit(*_):
    raise KeyboardInterrupt


def require_display(env):
    if not env.get("DISPLAY"):
        raise RuntimeError("DISPLAY is not set")
    subprocess.run(["xdpyinfo"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                   check=True, timeout=4)


def config_path():
    home = Path(os.environ.get("DESK_CONFIG_HOME", os.environ.get("XDG_CONFIG_HOME", str(Path.home() / ".config")) + "/desk"))
    return home / "effects.json"


def recv_line(sock):
    data = bytearray()
    while len(data) < 512:
        chunk = sock.recv(1)
        if not chunk or chunk == b"\n":
            return data.decode("utf-8")
        data.extend(chunk)
    raise ValueError("request too long")


def start(args):
    commands("xdpyinfo", "xprop", "xsetroot", "xterm", "dmenu_run", args.wm)
    env = os.environ.copy()
    require_display(env)
    check = subprocess.run(["xprop", "-root", "_NET_SUPPORTING_WM_CHECK"], env=env,
                           capture_output=True, text=True, timeout=3)
    if re.search(r"0x[0-9a-fA-F]+", check.stdout):
        raise RuntimeError("another window manager is already registered; use nested mode")
    panel_path = None
    companion = Path(shutil.which(args.wm)).resolve().parent / "desk-colors"
    colors = companion.read_text().strip().split() if companion.is_file() else []
    if len(colors) != 2 or any(not re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in colors):
        colors = ["#101010", "#dedede"]
    env["DESK_BG"], env["DESK_FG"] = colors
    if args.panel:
        commands("xrandr")
        candidate = Path(shutil.which(args.wm)).resolve().parent / "desk-panel"
        if not candidate.is_file() or not os.access(candidate, os.X_OK):
            raise RuntimeError("--panel requires the custom dwm build")
        monitors = subprocess.check_output(["xrandr", "--listactivemonitors"], text=True, env=env, timeout=3)
        if not monitors.startswith("Monitors: 1"):
            raise RuntimeError("sidebar currently supports one active monitor")
        panel_path = candidate
        env["DESK_PANEL"] = "1"
    else:
        env.pop("DESK_PANEL", None)
    # A private directory + unix socket confines changes to the launched session.
    with tempfile.TemporaryDirectory(prefix="desk-") as name:
        runtime = Path(name)
        address = runtime / "control.sock"
        env["DESK_SOCKET"] = str(address)
        # Prefer the launcher compiled alongside the selected custom WM.
        # A stock /usr/bin/dwm does not introduce an extra search directory.
        paths = [str(BASE / "bin")]
        if os.access(companion.parent / "desk-dmenu", os.X_OK):
            paths.append(str(companion.parent))
        env["PATH"] = os.pathsep.join(paths + [env.get("PATH", "")])
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as listener:
            listener.bind(str(address))
            listener.listen(4)
            listener.settimeout(0.3)
            effects = Effects(config_path(), runtime, env)
            wm = term = panel = None
            try:
                wm = subprocess.Popen([args.wm], env=env)
                time.sleep(0.35)
                if wm.poll() is not None:
                    raise RuntimeError("window manager exited during startup")
                subprocess.run(["xsetroot", "-solid", colors[0], "-name", time.strftime("%H:%M  |  Apps")], env=env,
                               check=True, timeout=3)
                if panel_path:
                    reserved = subprocess.check_output(["xprop", "-root", "_DESK_PANEL_WIDTH"], env=env, text=True, timeout=3)
                    if not re.search(r"=\s*104\s*$", reserved):
                        raise RuntimeError("custom window manager did not reserve panel space")
                    panel = subprocess.Popen([str(panel_path)], env=env)
                    time.sleep(0.25)
                    if panel.poll() is not None:
                        raise RuntimeError("sidebar exited during startup; retry without --panel")
                try:
                    effects.apply(effects.state, persist=False)
                except Exception as exc:
                    effects.error = str(exc)
                    print("effects disabled:", exc, file=sys.stderr)
                print("desk ready; control socket:", address, flush=True)
                if args.terminal:
                    term = subprocess.Popen(["xterm", "-bg", colors[0], "-fg", colors[1]], env=env)
                clock_minute = time.strftime("%Y%m%d%H%M")
                quit_requested = False
                while wm.poll() is None and not quit_requested:
                    now = time.strftime("%Y%m%d%H%M")
                    if now != clock_minute:
                        subprocess.run(["xsetroot", "-name", time.strftime("%H:%M  |  Apps")],
                                       env=env, timeout=3, check=False)
                        clock_minute = now
                    try:
                        conn, _ = listener.accept()
                    except socket.timeout:
                        continue
                    with conn:
                        conn.settimeout(1)
                        try:
                            request = recv_line(conn)
                            if request == "exit":
                                quit_requested = True
                            elif request != "status":
                                effects.apply(changed(effects.state, request))
                            pids = {"supervisor": os.getpid(), "window_manager": wm.pid}
                            if effects.proc is not None and effects.proc.poll() is None:
                                pids["compositor"] = effects.proc.pid
                            if panel is not None and panel.poll() is None:
                                pids["panel"] = panel.pid
                            reply = {"ok": True, **effects.status(), "pids": pids}
                        except Exception as exc:
                            reply = {"ok": False, "error": str(exc), "status": effects.status()}
                        try:
                            conn.sendall((json.dumps(reply) + "\n").encode())
                        except OSError:
                            pass
                return 0 if quit_requested else wm.returncode
            finally:
                effects.close()
                stop(panel)
                stop(term)
                stop(wm)


def nested(args):
    server = "Xvfb" if args.headless else "Xephyr"
    commands(server, "xauth", "xdpyinfo")
    if not args.headless:
        require_display(os.environ)
    if not re.fullmatch(r"[1-9][0-9]{2,3}x[1-9][0-9]{2,3}", args.size):
        raise ValueError("size must be WIDTHxHEIGHT")
    with tempfile.TemporaryDirectory(prefix="desk-x11-") as name:
        root = Path(name)
        candidates = list(range(90, 200))
        random.shuffle(candidates)
        number = next((n for n in candidates if not Path(f"/tmp/.X{n}-lock").exists()
                       and not Path(f"/tmp/.X11-unix/X{n}").exists()), None)
        if number is None:
            raise RuntimeError("no free nested display")
        display = f":{number}"
        auth = root / "authority"
        auth.touch(mode=0o600)
        subprocess.run(["xauth", "-f", str(auth), "add", display, ".", secrets.token_hex(16)],
                       check=True, stdout=subprocess.DEVNULL)
        env = os.environ | {"DISPLAY": display, "XAUTHORITY": str(auth),
                            "DESK_CONFIG_HOME": str(root / "config")}
        cmd = [server, display, "-auth", str(auth), "-nolisten", "tcp"]
        cmd += ["-screen", "0", args.size + "x24"] if args.headless else ["-screen", args.size]
        # Xephyr needs the host DISPLAY and host Xauthority; its clients receive the private cookie.
        xserver = subprocess.Popen(cmd)
        helper = None
        try:
            for _ in range(50):
                if xserver.poll() is not None:
                    raise RuntimeError("nested X server failed to start")
                probe = subprocess.run(["xdpyinfo"], env=env, stdout=subprocess.DEVNULL,
                                        stderr=subprocess.DEVNULL, timeout=2)
                if probe.returncode == 0:
                    break
                time.sleep(0.1)
            else:
                raise RuntimeError("nested display did not become ready")
            launch = [sys.executable, str(Path(__file__).resolve()), "start", "--wm", args.wm]
            if args.terminal:
                launch.append("--terminal")
            if args.panel:
                launch.append("--panel")
            helper = subprocess.Popen(launch, env=env)
            while xserver.poll() is None and helper.poll() is None:
                time.sleep(0.2)
            return helper.returncode if helper.poll() is not None else 0
        finally:
            stop(helper)
            stop(xserver)


def request(parts):
    address = os.environ.get("DESK_SOCKET")
    if not address:
        raise RuntimeError("no desk control socket; run inside a desk session")
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as conn:
        conn.settimeout(10)
        conn.connect(address)
        conn.sendall(("status" if parts == ["measure"] else " ".join(parts)).encode() + b"\n")
        result = json.load(conn.makefile("r"))
    if parts == ["measure"] and result.get("ok"):
        result["measurement"] = measure(result["pids"])
    print(json.dumps(result, indent=2))
    return 0 if result.get("ok") else 1


def parser():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="action", required=True)
    for action in ("start", "nested"):
        s = sub.add_parser(action)
        s.add_argument("--wm", default=os.environ.get("DESK_WM", "dwm"))
        s.add_argument("--terminal", action="store_true")
        s.add_argument("--panel", action="store_true")
        if action == "nested":
            s.add_argument("--headless", action="store_true")
            s.add_argument("--size", default="1280x800")
    sub.add_parser("status")
    sub.add_parser("measure")
    sub.add_parser("exit")
    s = sub.add_parser("effects")
    s.add_argument("effect", choices=["corners", "shadows", "animations", "all"])
    s.add_argument("value", choices=["on", "off"])
    s = sub.add_parser("profile")
    s.add_argument("profile", choices=["minimal", "standard", "enhanced"])
    return p


def main():
    args = parser().parse_args()
    signal.signal(signal.SIGTERM, signal_exit)
    try:
        if args.action == "start":
            return start(args)
        if args.action == "nested":
            return nested(args)
        return request(sys.argv[1:])
    except KeyboardInterrupt:
        return 130
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        print("desk:", exc, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
