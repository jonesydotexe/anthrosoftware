"""Exercise actual nested Xvfb launcher, private control socket and cleanup."""
import json
import os
import select
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]

def main():
    proc = subprocess.Popen([sys.executable, str(BASE / "deskctl.py"), "nested", "--headless", "--terminal"],
                            stdout=subprocess.PIPE, text=True)
    address = None
    try:
        assert select.select([proc.stdout], [], [], 20)[0], "nested readiness timed out"
        line = proc.stdout.readline()
        assert line.startswith("desk ready; control socket:"), line
        address = Path(line.split(": ", 1)[1].strip())
        env = os.environ | {"DESK_SOCKET": str(address)}
        data = subprocess.check_output([sys.executable, str(BASE / "deskctl.py"), "status"], env=env,
                                       timeout=10, text=True)
        assert json.loads(data)["ok"]
        print("nested Xvfb launcher passed")
    finally:
        if proc.poll() is None:
            proc.terminate()
            proc.wait(timeout=10)
        proc.stdout.close()
    assert address is not None and not address.exists(), "control socket leaked"

if __name__ == "__main__":
    main()
