"""Check a stream without executing an application."""
import runpy
import sys
from pathlib import Path

check = runpy.run_path(str(Path(__file__).with_name("streams.py")))["check"]

if __name__ == "__main__":
    sys.exit(check(sys.argv[1:], sys.stdin.buffer, sys.stdout.buffer, sys.stderr))
