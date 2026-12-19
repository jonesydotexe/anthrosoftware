#!/usr/bin/env python3
"""Single-writer DEV workflow adapter; no new application or arbitrary task execution."""
import argparse
import contextlib
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools.plan import plan
from tools.verify import verify

POLICY = {
    "version": 1, "branch_prefix": "dev", "scope": "module-audit",
    "allowed_actions": ["inventory", "check"],
    "approval": {"main_merge": "explicit-owner-review-required", "automatic_merge": False},
    "write_root": "context/run", "single_writer": True,
}
STATE = "context/run/state.json"
CATALOG = "context/tasks.json"
SCOPE = "context/policy.json"
ACTIONS = {
    "inventory": (["core/taxonomy.json"], "context/run/inventory.json"),
    "check": (["core/taxonomy.json", "context/run/inventory.json"], "context/run/check.json"),
}
ID = re.compile(r"[0-9]{2}-[a-z][a-z0-9-]*\Z")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def path(name):
    p = Path(name)
    require(not p.is_absolute() and ".." not in p.parts and p.as_posix() == name,
            "noncanonical path")
    current = ROOT
    for part in p.parts:
        current /= part
        require(not current.is_symlink(), "symlink forbidden: " + name)
    require(current.resolve().is_relative_to(ROOT), "path leaves repository")
    return current


def unique(pairs):
    out = {}
    for key, value in pairs:
        require(key not in out, "duplicate JSON key: " + key)
        out[key] = value
    return out


def load(name):
    return json.loads(path(name).read_text(encoding="utf-8"), object_pairs_hook=unique,
                      parse_constant=lambda v: (_ for _ in ()).throw(ValueError("invalid JSON constant")))


def serial(obj):
    return (json.dumps(obj, sort_keys=True, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode()


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def filehash(name):
    p = path(name)
    require(p.is_file(), "missing required input: " + name)
    return digest(p.read_bytes())


def save(name, value):
    require(name == STATE or name in {v[1] for v in ACTIONS.values()}, "write outside scope")
    dest = path(name)
    require(dest.parent.is_dir(), "missing run directory")
    fd, temp = tempfile.mkstemp(prefix=".checkpoint-", dir=dest.parent)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(serial(value))
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp, dest)
        directory = os.open(dest.parent, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args], text=True,
                                   stderr=subprocess.DEVNULL).strip()


def branch():
    require(Path(git("rev-parse", "--show-toplevel")).resolve() == ROOT, "not repository root")
    return git("branch", "--show-current")


def writable():
    b = branch()
    require(b == "dev" or b.startswith("dev/"), "writes require DEV branch")
    return b


@contextlib.contextmanager
def lock():
    # Lock the persistent directory inode, not the replaceable checkpoint file.
    fd = os.open(path("context/run"), os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield
    finally:
        os.close(fd)


def order(rows):
    task_input = {k: {"minutes": 1, "after": v["after"]} for k, v in rows.items()}
    result = plan("sequence", {"tasks": task_input})
    require(not result["conflicts"], "dependency cycle")
    return result["schedule"]


def catalog():
    require(serial(load(SCOPE)) == serial(POLICY), "conflicting or unsupported scope policy")
    doc = load(CATALOG)
    require(set(doc) == {"version", "tasks"} and type(doc["version"]) is int and
            doc["version"] == 1 and isinstance(doc["tasks"], list), "invalid catalog")
    rows = {}
    for row in doc["tasks"]:
        require(isinstance(row, dict) and set(row) == {"id", "scope", "action", "after", "inputs", "output"},
                "invalid task fields")
        key = row["id"]
        require(isinstance(key, str) and ID.fullmatch(key) and key not in rows, "invalid or duplicate task id")
        require(row["scope"] == POLICY["scope"] and row["action"] in ACTIONS, "task scope conflict")
        inputs, output = ACTIONS[row["action"]]
        require(row["inputs"] == inputs and row["output"] == output, "unapproved input or output")
        require(isinstance(row["after"], list) and all(isinstance(x, str) for x in row["after"])
                and len(set(row["after"])) == len(row["after"]), "invalid dependency list")
        rows[key] = row
    require(len(rows) == len(ACTIONS) and {r["action"] for r in rows.values()} == set(ACTIONS), "unexpected task set")
    require(all(set(v["after"]) <= rows.keys() for v in rows.values()), "unknown task dependency")
    sequence = order(rows)
    producer = {v["output"]: k for k, v in rows.items()}
    for key, row in rows.items():
        require(all(p not in producer or producer[p] in row["after"] for p in row["inputs"]),
                "missing producer dependency")
    return rows, sequence


def hashes(row):
    return {p: filehash(p) for p in [SCOPE, CATALOG, "context/control.py", "tools/plan.py", "tools/verify.py", "tools/fields.py", *row["inputs"]]}


def inventory():
    data = load("core/taxonomy.json")
    domains = data["domains"]
    apps = [c for d in domains for c in d["categories"]]
    require(len(domains) == 5 and all(len(d["categories"]) == 5 for d in domains)
            and all(len(c["operations"]) == 5 for c in apps), "matrix changed")
    labels = [d["name"] for d in domains] + [c["name"] for c in apps] + [o for c in apps for o in c["operations"]]
    require(len(labels) == len(set(labels)) == 155, "taxonomy identity collision")
    rows = {c["name"]: {"after": c["dependencies"]} for c in apps}
    require(all(set(v["after"]) <= rows.keys() for v in rows.values()), "unknown module dependency")
    sequence = order(rows)
    return {"domains": 5, "applications": 25, "operations": 125,
            "taxonomy_sha256": filehash("core/taxonomy.json"),
            "dependencies": {k: v["after"] for k, v in sorted(rows.items())},
            "order": sequence}


def result(row):
    expected = inventory()
    if row["action"] == "inventory":
        return expected
    observed = load("context/run/inventory.json")
    require(observed == expected, "inventory does not match canonical taxonomy")
    raw = path("context/run/inventory.json").read_bytes()
    require(raw == serial(expected), "inventory is not canonical")
    claim = raw.decode("utf-8")
    checked = verify("authenticate", {"claim": claim, "evidence": {"inventory": claim},
                                      "criteria": {"sha256": digest(serial(expected))}})
    require(checked["verdict"] == "digest_match", "digest check failed")
    return {"status": "pass", "inventory_sha256": digest(raw),
            "taxonomy_sha256": expected["taxonomy_sha256"]}


def checkpoint(rows, sequence):
    doc = load(STATE)
    require(set(doc) == {"version", "tasks"} and type(doc["version"]) is int and
            doc["version"] == 1 and isinstance(doc["tasks"], dict) and doc["tasks"].keys() == rows.keys(),
            "invalid execution state")
    entries = doc["tasks"]
    require(sum(isinstance(v, dict) and v.get("status") == "running" for v in entries.values()) <= 1,
            "multiple running tasks")
    for key in sequence:
        entry, row = entries[key], rows[key]
        require(isinstance(entry, dict), "invalid checkpoint")
        status = entry.get("status")
        require(status in ("pending", "running", "done"), "invalid status")
        fields = {"status"} if status == "pending" else {"status", "inputs"}
        if status == "done":
            fields.add("output_sha256")
        require(set(entry) == fields, "invalid checkpoint fields")
        if status != "pending":
            require(all(entries[d]["status"] == "done" for d in row["after"]), "unsatisfied dependency")
            require(hashes(row) == entry["inputs"], "changed checkpoint inputs; manual review required")
        p = path(row["output"])
        if status == "pending":
            require(not p.exists(), "unexpected output for pending task")
        elif status == "done":
            require(filehash(row["output"]) == entry["output_sha256"] and p.read_bytes() == serial(result(row)),
                    "completed output invalid")
        elif p.exists():
            require(p.read_bytes() == serial(result(row)), "interrupted output differs; manual review required")
    return doc


def next_task(rows, sequence, state):
    tasks = state["tasks"]
    running = [k for k in sequence if tasks[k]["status"] == "running"]
    ready = [k for k in sequence if tasks[k]["status"] == "pending"
             and all(tasks[d]["status"] == "done" for d in rows[k]["after"])]
    return (running or ready or [None])[0]


def run_next():
    writable()
    with lock():
        rows, sequence = catalog()
        state = checkpoint(rows, sequence)
        key = next_task(rows, sequence, state)
        if key is None:
            return {"status": "complete"}
        row = rows[key]
        before = hashes(row)
        state["tasks"][key] = {"status": "running", "inputs": before}
        save(STATE, state)
        artifact = result(row)
        require(hashes(row) == before, "inputs changed during execution")
        if path(row["output"]).exists():
            require(path(row["output"]).read_bytes() == serial(artifact), "interrupted output differs")
        else:
            save(row["output"], artifact)
        require(hashes(row) == before, "inputs changed before completion")
        state["tasks"][key] = {"status": "done", "inputs": before, "output_sha256": filehash(row["output"])}
        save(STATE, state)
        return {"task": key, "status": "done", "output": row["output"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["Next", "Diff", "Fork", "Rollback", "Merge", "Audit", "Print"])
    parser.add_argument("target", nargs="?")
    args = parser.parse_args()
    try:
        if args.command == "Merge":
            raise ValueError("merge disabled; owner approval of exact revision and separate Git review required")
        require(args.target is None or args.command in ("Fork", "Rollback"), "unexpected target")
        if args.command == "Next":
            out = run_next()
        elif args.command == "Fork":
            require(args.target and re.fullmatch(r"[a-z][a-z0-9-]{0,62}", args.target), "provide fork slug")
            writable()
            require(not git("status", "--porcelain"), "commit or review working-tree changes first")
            rows, sequence = catalog()
            checkpoint(rows, sequence)
            name = "fork/" + args.target
            git("branch", name)
            out = {"created": name, "base": git("rev-parse", "HEAD"), "checkout": False}
        elif args.command == "Rollback":
            require(args.target and re.fullmatch(r"[a-f0-9]{40}", args.target), "provide full commit SHA")
            writable()
            git("merge-base", "--is-ancestor", args.target, "HEAD")
            require(git("rev-list", "--parents", "-n", "1", args.target).count(" ") == 1,
                    "rollback target must have exactly one parent")
            out = {"status": "review-required", "proposed": ["git", "revert", args.target],
                   "executed": False, "reason": "review affected files and state first"}
        elif args.command == "Diff":
            out = {"branch": branch(), "working_tree": git("status", "--short"),
                   "tracked_diff": git("diff", "HEAD", "--")}
        else:
            rows, sequence = catalog()
            state = checkpoint(rows, sequence)
            out = {"branch": branch(), "scope": POLICY["scope"], "next": next_task(rows, sequence, state),
                   "state": state, "task_catalog": CATALOG,
                   "authority": SCOPE}
            if args.command == "Audit":
                inventory()
                out["structural_validation"] = "pass"
        print(json.dumps(out, sort_keys=True, ensure_ascii=False, allow_nan=False))
        return 0
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError) as exc:
        print(f"context: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
