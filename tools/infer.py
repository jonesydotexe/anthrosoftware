"""Finite positive implications and explicitly tentative tag patterns."""
from tools.fields import mapping, require, strings, text


def infer(op, obj):
    facts = set(strings(obj.get("premises")))
    rules = mapping(obj.get("inference_rules", {}), ["if_all", "samples", "goal"])
    trace = []
    if op in ("induce", "generalise"):
        rows = rules.get("samples")
        require(isinstance(rows, list) and len(rows) >= 2)
        samples = [set(strings(row)) for row in rows]
        require(all(facts <= row for row in samples))
        result = []
        for tag in sorted(set.union(*samples) - facts):
            count = sum(tag in row for row in samples)
            if count == len(samples) or (op == "induce" and count * 2 > len(samples)):
                result.append(tag)
                trace.append({"candidate": tag, "support": count, "samples": len(samples)})
    else:
        implications = mapping(rules.get("if_all"))
        require(len(implications) <= 256)
        pending = {text(k): set(strings(v)) for k, v in implications.items()}
        original = facts.copy()
        while True:
            new = sorted(k for k, needs in pending.items() if k not in facts and needs <= facts)
            if not new:
                break
            for k in new:
                trace.append({"fact": k, "from": sorted(pending[k])})
            facts.update(new)
            if op == "deduce":
                break
        result = sorted(facts - original)
        if op == "conclude":
            goal = text(rules.get("goal"))
            result = {"goal": goal, "established": goal in facts}
    return {"conclusions": result, "derivation": trace}
