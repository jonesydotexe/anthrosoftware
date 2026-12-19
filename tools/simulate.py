"""Seeded discrete accumulation with optional integer noise."""
from random import Random
from tools.fields import integer, mapping, require


def simulate(op, obj):
    model = mapping(obj.get("model"), ["initial", "delta"])
    initial = integer(model.get("initial"))
    delta = integer(model.get("delta"))
    p = mapping(obj.get("parameters", {}), ["steps", "noise", "runs", "deltas"])
    steps = integer(p.get("steps", 5), 1, 256)
    noise = integer(p.get("noise", 0), 0)
    seed = integer(obj.get("seed", 0))
    repeat = op in ("repeat", "experiment")
    vary = op in ("vary", "experiment")
    require((repeat or "runs" not in p) and (vary or "deltas" not in p))
    runs = integer(p.get("runs", 3), 1, 32) if repeat else 1
    deltas = p.get("deltas", [delta])
    require(isinstance(deltas, list) and 1 <= len(deltas) <= 16)
    require(not vary or len(set(integer(v) for v in deltas)) > 1)
    if op == "model":
        return {"outcome_summary": {"initial": initial, "delta": delta,
                                    "steps": steps, "noise": noise, "seed": seed}}
    histories, summary = [], []
    for rate in deltas:
        integer(rate)
        ends = []
        for r in range(runs):
            rng = Random(seed + r)
            states = [initial]
            for _ in range(steps):
                states.append(states[-1] + rate + rng.randint(-noise, noise))
            ends.append(states[-1])
            histories.append({"delta": rate, "seed": seed + r, "values": states})
        summary.append({"delta": rate, "finals": ends, "min": min(ends), "max": max(ends)})
    return {"state_history": histories, "outcome_summary": summary}
