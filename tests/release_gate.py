"""Fail closed on absent, unexpected or unsuccessful Actions job results."""
import json
import os

REQUIRED = "validate mytho safari workstations viewer xfce demo-check think-check context-check composite archive-transfer".split()


def check(results):
    if not isinstance(results, dict) or set(results) != set(REQUIRED):
        raise SystemExit("Incomplete or unexpected validation job set")
    for job in REQUIRED:
        entry = results[job]
        if not isinstance(entry, dict) or entry.get("result") != "success":
            raise SystemExit(f"Release blocked by {job}")
    print("All required validations passed")


if __name__ == "__main__":
    check(json.loads(os.environ["RESULTS"]))

