"""Deterministic dependency ordering and greedy resource allocation."""
from tools.fields import mapping, integer, require, strings, text


def plan(op, obj):
    tasks = mapping(obj.get("tasks"))
    require(1 <= len(tasks) <= 256)
    lengths, needs = {}, {}
    for key, row in tasks.items():
        text(key)
        mapping(row, ["minutes", "after"])
        lengths[key] = integer(row.get("minutes"), 1)
        needs[key] = set(strings(row.get("after", [])))
        require(needs[key] <= tasks.keys())
    resources = strings(obj.get("resources", ["self"]))
    require(resources and len(resources) == len(set(resources)))
    limits = mapping(obj.get("constraints", {}), ["start", "deadline"])
    start = integer(limits.get("start", 0), 0)
    deadline = integer(limits.get("deadline", 10**15), start, 10**15)
    order, conflicts = [], []
    pending = set(tasks)
    while pending:
        ready = sorted(k for k in pending if not needs[k] & pending)
        if not ready:
            conflicts.append({"blocked_by_cycle": sorted(pending)})
            break
        pending.difference_update(ready)
        order.extend(ready)
    if op == "intend":
        schedule = {"tasks": sorted(tasks), "minutes": sum(lengths.values())}
    elif op == "prepare":
        schedule = {"ready": sorted(k for k in tasks if not needs[k]), "resources": resources}
    elif op == "sequence":
        schedule = order
    else:
        free = {r: start for r in (resources if op == "allocate" else resources[:1])}
        ends, schedule = {}, []
        for key in order:
            earliest = max((ends[d] for d in needs[key]), default=start)
            worker = min(free, key=lambda r: (max(earliest, free[r]), r))
            begin = max(free[worker], earliest)
            ends[key] = free[worker] = begin + lengths[key]
            schedule.append({"task": key, "resource": worker, "start": begin, "end": ends[key]})
            if ends[key] > deadline:
                conflicts.append({"task": key, "late_by": ends[key] - deadline})
    return {"schedule": schedule, "conflicts": conflicts}
