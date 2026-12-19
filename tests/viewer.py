"""Disposable Xvfb only. No worker, credentials or external target."""
import json, os, socket, struct, subprocess as sp, time
from pathlib import Path

cmd = next(l for l in Path("workstations/desktop.sh").read_text().splitlines() if l.startswith("CMD "))
args = json.loads(cmd[4:])[-1].split("; x11vnc ")[1].split(" & vnc=")[0].split()
assert args[:4] == ["-norc", "-viewonly", "-noremote", "-nosel"]
assert "-localhost" in args and "-passwdfile" in args

def run(view):
    flags = args[:4].copy()
    if not view:
        flags.remove("-viewonly")
    server = sp.Popen(["x11vnc", *flags, "-localhost", "-nopw", "-rfbport", "5998",
                       "-forever", "-noxdamage", "-quiet"])
    try:
        for _ in range(60):
            assert server.poll() is None
            try:
                s = socket.create_connection(("127.0.0.1", 5998), 3)
                break
            except ConnectionRefusedError:
                time.sleep(.1)
        else:
            raise TimeoutError()
        with s, s.makefile("rb") as f:
            assert f.read(12).startswith(b"RFB ")
            s.sendall(b"RFB 003.008\n")
            assert 1 in f.read(f.read(1)[0])
            s.sendall(b"\x01")
            assert f.read(4) == bytes(4)
            s.sendall(b"\x01")
            header = f.read(24)
            f.read(int.from_bytes(header[20:], "big"))
            # Require a framebuffer update before attempting input.
            s.sendall(struct.pack(">BBHHHH", 3, 0, 0, 0, 1, 1))
            assert f.read(1) == b"\0"
            time.sleep(.4)
            sp.run(["xdotool","mousemove","80","80"],check=True)
            with open("events.log","w+") as log:
                events = sp.Popen(["stdbuf","-oL","xev","-root","-event","keyboard","-event","button",
                                   "-event","property"],stdout=log)
                try:
                    # Observe a harmless property change before sending input.
                    # A fixed delay can miss the presses on a busy runner.
                    with open("events.log") as probe:
                        for _ in range(50):
                            assert events.poll() is None
                            sp.run(["xprop", "-root", "-f", "ANTHRO_READY", "8s",
                                    "-set", "ANTHRO_READY", "ready"], check=True)
                            time.sleep(.1)
                            if "ANTHRO_READY" in probe.read():
                                break
                        else:
                            raise TimeoutError("xev did not observe the readiness marker")
                    for down in (1,0):
                        s.sendall(struct.pack(">BBHI",4,down,0,ord("a")))
                        s.sendall(struct.pack(">BBHH",5,down,140,120))
                        time.sleep(.2)
                    time.sleep(.6)
                    assert events.poll() is None and server.poll() is None
                finally:
                    events.terminate()
                    events.wait()
                log.seek(0)
                data = log.read()
            pos = sp.check_output(["xdotool","getmouselocation","--shell"],text=True)
            assert ("KeyPress event" in data) == (not view), data
            assert ("ButtonPress event" in data) == (not view), data
            assert ("X=80\nY=80\n" if view else "X=140\nY=120\n") in pos, pos
            print("PASS", "view only" if view else "positive control")
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except sp.TimeoutExpired:
            server.kill()
            server.wait(timeout=5)

run(False)
run(True)
