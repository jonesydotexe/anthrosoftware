"""Shared framing and dispatch for validated record streams."""
import json
from decimal import Decimal, InvalidOperation
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
USAGE = "usage: check-cli.py (inputs|outputs) app operation"


def unique(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("duplicate key")
    return result


def reject(value):
    raise ValueError("invalid number")


def check(args, source, target, errors, transform=None):
    if len(args) != 3 or args[0] not in ("inputs", "outputs"):
        print(USAGE, file=errors)
        return 2
    side, name, operation = args
    try:
        registry = json.loads((ROOT / "core/taxonomy.json").read_text(encoding="utf-8"))
        apps = {c["name"]: c for d in registry["domains"] for c in d["categories"]}
        if name not in apps or operation not in apps[name]["operations"]:
            print("unknown application or operation", file=errors)
            return 2
        allowed = set(apps[name][side])
        for line, raw in enumerate(source, 1):
            try:
                if not raw.endswith(b"\n") or b"\r" in raw:
                    raise ValueError("expected LF")
                obj = json.loads(raw.decode("utf-8"), object_pairs_hook=unique,
                                 parse_constant=reject, parse_float=Decimal)
                if not isinstance(obj, dict) or not obj or not obj.keys() <= allowed:
                    raise ValueError("unexpected roles")
                if transform is not None:
                    result = transform(operation, obj)
                    if not result or not result.keys() <= set(apps[name]["outputs"]):
                        raise RuntimeError("unexpected output roles")
                    raw = (json.dumps(result, allow_nan=False, separators=(",", ":")) + "\n").encode()
            except (ValueError, InvalidOperation, RecursionError):
                print(f"{name} {operation}: invalid {side} record {line}", file=errors)
                return 3
            target.write(raw)
            target.flush()
        target.flush()
        return 0
    except (OSError, ValueError, KeyError, TypeError, RuntimeError):
        print("registry or stream failure", file=errors)
        return 1

