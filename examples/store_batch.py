"""Compose Store operations on one supplied collection per JSON line."""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.fields import mapping, require
from tools.store import store
from tools.streams import reject, unique


def batch(record):
    mapping(record, ["collection", "steps"])
    state = record.get("collection")
    steps = record.get("steps")
    require(isinstance(steps, list) and 1 <= len(steps) <= 100)
    receipts = []
    for step in steps:
        mapping(step, ["operation", "object_id", "storage_request"])
        op = step.get("operation")
        require(op in ("save", "load", "copy", "archive", "delete"))
        result = store(op, {"collection": state, "object_id": step.get("object_id"),
                            "storage_request": step.get("storage_request", {})})
        receipts.append(result["receipt"])
        state = result["object_state"]
    return {"receipts": receipts, "object_state": state}


def main():
    if len(sys.argv) != 1:
        print("usage: python3 examples/store_batch.py", file=sys.stderr)
        return 2
    try:
        for number, line in enumerate(sys.stdin.buffer, 1):
            try:
                require(line.endswith(b"\n") and b"\r" not in line)
                record = json.loads(line.decode("utf8"), object_pairs_hook=unique,
                                    parse_constant=reject)
                output = json.dumps(batch(record), separators=(",", ":"))
            except (ValueError, RecursionError):
                print(f"store batch: invalid record {number}", file=sys.stderr)
                return 3
            print(output, flush=True)
    except OSError:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
