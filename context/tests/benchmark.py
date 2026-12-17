"""Measure declared context bytes and isolated local fixture execution; no model tokens."""
import json
from pathlib import Path
import statistics
import time
from test_control import Walk, SOURCE, INITIAL

ROUTING = ["AGENTS.md", "context/context.md", "context/policy.json", "context/tasks.json",
           "context/run/state.json", "context/specification.md", "core/taxonomy.json"]


def total(root, paths):
    return sum(len((json.dumps(INITIAL, sort_keys=True, indent=2) + "\n").encode())
               if p == 'context/run/state.json' else (root / p).stat().st_size for p in paths)


def sample():
    w = Walk()
    w.setUp()
    try:
        start = time.perf_counter()
        w.call("Print")
        w.call("Next")
        w.call("Next")
        w.call("Audit")
        elapsed = (time.perf_counter() - start) * 1000
        return elapsed
    finally:
        w.tearDown()


def recovery():
    w = Walk()
    w.setUp()
    try:
        w.simulate_interruption(with_output=True)
        start = time.perf_counter()
        w.call("Next")
        w.call("Audit")
        return (time.perf_counter() - start) * 1000
    finally:
        w.tearDown()


def main():
    # A hypothetical all-docs baseline over the same repository, not a measured
    # historical agent conversation. Exclude generated results and test scripts.
    baseline = set(ROUTING) | {"README.md", "mytho/readme.md", "desk/readme.md"}
    baseline |= {str(p.relative_to(SOURCE)) for p in (SOURCE / "docs").glob("*.md")}
    baseline |= {"context/audit.md", "context/decisions.md", "context/roadmap.md"}
    scoped = total(SOURCE, ROUTING)
    broad = total(SOURCE, baseline)
    timings = [sample() for _ in range(10)]
    replays = [recovery() for _ in range(10)]
    print(json.dumps({"declared_context_bytes": scoped, "hypothetical_all_docs_bytes": broad,
                      "byte_reduction_percent": round(100*(1-scoped/broad), 2),
                      "workflow_ms_median_10": round(statistics.median(timings), 2),
                      "recovery_ms_median_10": round(statistics.median(replays), 2),
                      "fixture_workflows_passed": len(timings), "fixture_recoveries_passed": len(replays),
                      "baseline_files": sorted(baseline), "scoped_files": ROUTING}, indent=2))

if __name__ == "__main__":
    main()
